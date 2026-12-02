// =====================================================================
// Patrimônio — ANEXOS de documentos dos bens (PDF, imagens).
// Bucket privado "patrimonio-anexos" (criado na migração
// 20261204090000): upload, listagem de metadados, download via signed
// URL e exclusão (arquivo + registro). A tabela patrimonio_bens_anexos
// ainda não está nos types gerados, então as queries passam pelo
// `queryFrom` (mesmo padrão de src/services/patrimonio.ts).
// Permissões: RLS da tabela e policies do bucket seguem o modelo dos
// bens — quem acessa o financeiro do bem (dono, membro liberado, master
// via usuario_pode_acessar_financeiro) vê e gerencia os anexos.
// =====================================================================
import { supabase } from '@/lib/supabase/client'

export const BUCKET_ANEXOS = 'patrimonio-anexos'
export const TAMANHO_MAXIMO_BYTES = 10 * 1024 * 1024 // 10 MB por arquivo

const MIME_ACEITOS = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']

// Client sem a união de relations tipada (tabela mais nova que os types
// gerados); devolve o builder padrão do PostgREST.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const queryFrom = (supabase as any).from.bind(supabase) as (relation: string) => any

export interface PatrimonioBemAnexo {
  id: string
  bem_id: string
  user_id: string
  nome: string // nome de exibição (nome original do arquivo)
  storage_path: string // caminho dentro do bucket: "<bem_id>/<uuid>-<arquivo>"
  tamanho: number | null // bytes
  mime_type: string | null
  created_at: string
}

export interface ValidacaoArquivo {
  ok: boolean
  erro?: string
}

// Valida tipo e tamanho ANTES do upload (o Storage aceitaria qualquer coisa).
export function validarArquivoAnexo(arquivo: File): ValidacaoArquivo {
  const mime = (arquivo.type || '').toLowerCase()
  if (MIME_ACEITOS.indexOf(mime) === -1) {
    // Fallback pela extensão quando o navegador não informa o MIME.
    const ext = (arquivo.name.split('.').pop() || '').toLowerCase()
    const extOk = ['pdf', 'jpg', 'jpeg', 'png', 'webp'].includes(ext)
    if (!extOk) {
      return { ok: false, erro: 'Formato não suportado. Use PDF, JPG, PNG ou WEBP.' }
    }
  }
  if (arquivo.size > TAMANHO_MAXIMO_BYTES) {
    return { ok: false, erro: 'Arquivo maior que 10 MB.' }
  }
  if (arquivo.size <= 0) {
    return { ok: false, erro: 'Arquivo vazio.' }
  }
  return { ok: true }
}

export function formatarTamanhoBytes(bytes: number | null | undefined): string {
  const b = Number(bytes) || 0
  if (b < 1024) return `${b} B`
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(0)} KB`
  return `${(b / (1024 * 1024)).toFixed(1)} MB`
}

// Nome seguro para o caminho no Storage (sem acentos, barras ou caracteres
// de controle). O nome de exibição gravado continua sendo o original.
const nomeSeguro = (nome: string) =>
  nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w.\- ()]+/g, '_')
    .slice(-120) || 'arquivo'

export const PatrimonioAnexosService = {
  // Lista os anexos de um bem (o RLS filtra pelo acesso ao financeiro).
  async listar(bemId: string): Promise<PatrimonioBemAnexo[]> {
    const { data, error } = await queryFrom('patrimonio_bens_anexos')
      .select('*')
      .eq('bem_id', bemId)
      .order('created_at', { ascending: true })
    if (error) throw error
    return (data as PatrimonioBemAnexo[]) || []
  },

  // Upload do arquivo + insert do metadado. Se o insert falhar após o
  // upload, o arquivo órfão é removido do Storage antes de propagar o erro
  // (o registro do anexo só existe com upload E metadado gravados).
  async enviar(bemId: string, arquivo: File): Promise<PatrimonioBemAnexo> {
    const validacao = validarArquivoAnexo(arquivo)
    if (!validacao.ok) throw new Error(validacao.erro)

    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) throw new Error('Usuário não autenticado')

    const idTemp = crypto.randomUUID()
    const path = `${bemId}/${idTemp}-${nomeSeguro(arquivo.name)}`

    const { error: erroUpload } = await supabase.storage.from(BUCKET_ANEXOS).upload(path, arquivo, {
      contentType: arquivo.type || 'application/octet-stream',
      upsert: false,
    })
    if (erroUpload) throw erroUpload

    const { data, error } = await queryFrom('patrimonio_bens_anexos')
      .insert({
        bem_id: bemId,
        user_id: user.id,
        nome: arquivo.name,
        storage_path: path,
        tamanho: arquivo.size,
        mime_type: arquivo.type || null,
      })
      .select()
      .single()

    if (error) {
      // Insert falhou: limpa o arquivo órfão do bucket.
      await supabase.storage.from(BUCKET_ANEXOS).remove([path])
      throw error
    }
    return data as PatrimonioBemAnexo
  },

  // Download do arquivo ORIGINAL via signed URL do bucket privado
  // (gera a URL temporária, baixa como blob e dispara o salvar do
  // navegador com o nome original do anexo).
  async baixar(anexo: PatrimonioBemAnexo): Promise<void> {
    const { data, error } = await supabase.storage
      .from(BUCKET_ANEXOS)
      .createSignedUrl(anexo.storage_path, 60)
    if (error || !data) throw error || new Error('Não foi possível gerar o link de download.')

    const resposta = await fetch(data.signedUrl)
    if (!resposta.ok) throw new Error('Falha ao baixar o arquivo.')
    const blob = await resposta.blob()

    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = anexo.nome || 'anexo'
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  },

  // Exclusão: remove o objeto do Storage e depois o registro. A policy de
  // DELETE do bucket exige acesso ao financeiro do bem (join), igual ao
  // restante do modelo — se o storage falhar, nada muda na tabela.
  async excluir(anexo: PatrimonioBemAnexo): Promise<void> {
    const { error: erroStorage } = await supabase.storage
      .from(BUCKET_ANEXOS)
      .remove([anexo.storage_path])
    if (erroStorage) throw erroStorage

    const { error } = await queryFrom('patrimonio_bens_anexos').delete().eq('id', anexo.id)
    if (error) throw error
  },

  // Usado ao excluir um BEM inteiro: os anexos têm ON DELETE CASCADE na
  // tabela, mas os objetos do Storage precisam ser removidos ANTES (a
  // policy do bucket valida o join com o bem, que deixa de existir).
  async removerArquivosDoBem(bemId: string): Promise<void> {
    const anexos = await this.listar(bemId)
    if (anexos.length === 0) return
    await supabase.storage.from(BUCKET_ANEXOS).remove(anexos.map((a) => a.storage_path))
  },
}
