// =====================================================================
// Patrimônio — bloco de ANEXOS do bem, usado dentro da ficha do bem
// (criação E edição). Duas situações:
//  • bem já existe (edição): lista os anexos gravados + upload direto,
//    download via signed URL e exclusão com confirmação;
//  • bem novo (ainda sem id): arquivos ficam numa fila local (pendentes)
//    e sobem automaticamente logo após o cadastro do bem, na função
//    `enviarPendentes` chamada pela página — se o bem não for criado
//    (cancelar/erro), nada sobe.
// Visual do projeto: tema escuro, bordas #2A3441, verde #00D68F.
// =====================================================================
import { useEffect, useRef, useState } from 'react'
import {
  FileText,
  ImageIcon,
  Paperclip,
  Download,
  Trash2,
  Loader2,
  UploadCloud,
  AlertCircle,
} from 'lucide-react'
import { toast } from '@/hooks/use-toast'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  PatrimonioAnexosService,
  formatarTamanhoBytes,
  validarArquivoAnexo,
  TAMANHO_MAXIMO_BYTES,
  type PatrimonioBemAnexo,
} from '@/services/patrimonioAnexos'
import { formatDateBR } from '@/lib/formatters'

// Arquivo escolhido no formulário de um bem ainda não criado.
export interface AnexoPendente {
  id: string
  arquivo: File
  erro?: string
}

interface Props {
  bemId: string | null // null = bem novo (fila local)
  anexos: PatrimonioBemAnexo[]
  pendentes: AnexoPendente[]
  onAddPendentes: (arquivos: File[]) => void
  onRemoverPendente: (id: string) => void
  onAnexoEnviado: (anexo: PatrimonioBemAnexo) => void
  onAnexoExcluido: (id: string) => void
}

const iconeAnexo = (anexo: { mime_type: string | null; nome: string }, cls: string) => {
  const mime = (anexo.mime_type || '').toLowerCase()
  const ext = (anexo.nome.split('.').pop() || '').toLowerCase()
  const ehImagem = mime.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp'].includes(ext)
  return ehImagem ? <ImageIcon className={cls} /> : <FileText className={cls} />
}

export default function BlocoAnexosBem({
  bemId,
  anexos,
  pendentes,
  onAddPendentes,
  onRemoverPendente,
  onAnexoEnviado,
  onAnexoExcluido,
}: Props) {
  const [enviando, setEnviando] = useState(false)
  const [baixandoId, setBaixandoId] = useState<string | null>(null)
  const [excluindoId, setExcluindoId] = useState<string | null>(null)
  const [excluirAlvo, setExcluirAlvo] = useState<PatrimonioBemAnexo | null>(null)
  const [arrastando, setArrastando] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Dispara o upload imediatamente (bem já existe). Erro marca o arquivo
  // como pendente com a mensagem, para o usuário tentar de novo.
  const enviarAgora = async (arquivos: File[]) => {
    if (!bemId || arquivos.length === 0) return
    setEnviando(true)
    for (const arquivo of arquivos) {
      try {
        const anexo = await PatrimonioAnexosService.enviar(bemId, arquivo)
        onAnexoEnviado(anexo)
      } catch (e) {
        toast({
          title: `Erro ao enviar "${arquivo.name}"`,
          description: String(e?.message || e),
          variant: 'destructive',
        })
      }
    }
    setEnviando(false)
  }

  // Seleção/drag: valida aqui (feedback imediato); no bem novo entra na fila.
  const receberArquivos = (lista: FileList | null) => {
    if (!lista || lista.length === 0) return
    const validos: File[] = []
    for (const arquivo of Array.from(lista)) {
      const v = validarArquivoAnexo(arquivo)
      if (!v.ok) {
        toast({ title: `"${arquivo.name}"`, description: v.erro, variant: 'destructive' })
        continue
      }
      validos.push(arquivo)
    }
    if (validos.length === 0) return
    if (bemId) void enviarAgora(validos)
    else onAddPendentes(validos)
  }

  const baixar = async (anexo: PatrimonioBemAnexo) => {
    setBaixandoId(anexo.id)
    try {
      await PatrimonioAnexosService.baixar(anexo)
    } catch (e) {
      toast({
        title: 'Erro ao baixar anexo',
        description: String(e?.message || e),
        variant: 'destructive',
      })
    } finally {
      setBaixandoId(null)
    }
  }

  const confirmarExcluir = async () => {
    if (!excluirAlvo) return
    setExcluindoId(excluirAlvo.id)
    try {
      await PatrimonioAnexosService.excluir(excluirAlvo)
      onAnexoExcluido(excluirAlvo.id)
    } catch (e) {
      toast({
        title: 'Erro ao excluir anexo',
        description: String(e?.message || e),
        variant: 'destructive',
      })
    } finally {
      setExcluindoId(null)
      setExcluirAlvo(null)
    }
  }

  // Foco no botão quando a confirmação abre (padrão dos diálogos do projeto)
  const [acaoRef, setAcaoRef] = useState<HTMLButtonElement | null>(null)
  useEffect(() => {
    if (excluirAlvo && acaoRef) acaoRef.focus()
  }, [excluirAlvo, acaoRef])

  const temConteudo = anexos.length > 0 || pendentes.length > 0

  return (
    <div className="space-y-2 md:col-span-2">
      <Label className="text-xs text-gray-400">Anexos (PDF, imagens — até 10 MB cada)</Label>

      {/* Zona de upload: clique ou arraste */}
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setArrastando(true)
        }}
        onDragLeave={() => setArrastando(false)}
        onDrop={(e) => {
          e.preventDefault()
          setArrastando(false)
          receberArquivos(e.dataTransfer.files)
        }}
        disabled={enviando}
        className={`w-full rounded-lg border border-dashed px-4 py-4 text-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D68F]/25 ${
          arrastando
            ? 'border-[#00D68F] bg-[#00D68F]/10'
            : 'border-[#2A3441] bg-[#0B0F14] hover:border-[#00D68F]/50'
        }`}
        aria-label="Adicionar anexos: clique ou arraste PDF e imagens"
      >
        {enviando ? (
          <span className="flex items-center justify-center gap-2 text-sm text-[#00D68F]">
            <Loader2 className="w-4 h-4 animate-spin" /> Enviando…
          </span>
        ) : (
          <span className="flex flex-col items-center gap-1 text-sm text-gray-400">
            <UploadCloud className="w-5 h-5 text-gray-500" />
            <span>
              Clique ou arraste <span className="text-gray-200">PDF, JPG, PNG ou WEBP</span>
            </span>
            <span className="text-xs text-gray-500">Múltiplos arquivos · até 10 MB cada</span>
          </span>
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
        onChange={(e) => {
          receberArquivos(e.target.files)
          e.target.value = '' // permite reenviar o mesmo arquivo
        }}
      />

      {/* Fila local (bem ainda não cadastrado) */}
      {pendentes.map((p) => (
        <div
          key={p.id}
          className="flex items-center gap-2 rounded-lg border border-[#2A3441] bg-[#0B0F14] px-3 py-2"
        >
          {iconeAnexo(
            { mime_type: p.arquivo.type, nome: p.arquivo.name },
            'w-4 h-4 text-gray-400 shrink-0',
          )}
          <span className="flex-1 text-sm text-gray-200 truncate" title={p.arquivo.name}>
            {p.arquivo.name}
          </span>
          <span className="text-xs text-gray-500 shrink-0">
            {formatarTamanhoBytes(p.arquivo.size)} · enviará ao salvar
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onRemoverPendente(p.id)}
            aria-label={`Remover ${p.arquivo.name} da fila`}
            className="text-gray-400 hover:text-[#FF5C5C] cursor-pointer shrink-0"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      ))}

      {/* Anexos gravados */}
      {anexos.map((anexo) => (
        <div
          key={anexo.id}
          className="flex items-center gap-2 rounded-lg border border-[#2A3441] bg-[#0B0F14] px-3 py-2"
        >
          {iconeAnexo(anexo, 'w-4 h-4 text-gray-400 shrink-0')}
          <div className="flex-1 min-w-0">
            <p className="text-sm text-gray-200 truncate" title={anexo.nome}>
              {anexo.nome}
            </p>
            <p className="text-xs text-gray-500">
              {formatDateBR(anexo.created_at)} · {formatarTamanhoBytes(anexo.tamanho)}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => baixar(anexo)}
            disabled={baixandoId === anexo.id}
            aria-label={`Baixar ${anexo.nome}`}
            className="text-gray-400 hover:text-[#00D68F] cursor-pointer shrink-0"
          >
            {baixandoId === anexo.id ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setExcluirAlvo(anexo)}
            aria-label={`Excluir ${anexo.nome}`}
            className="text-gray-400 hover:text-[#FF5C5C] cursor-pointer shrink-0"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      ))}

      {/* Confirmação de exclusão do anexo */}
      <AlertDialog open={!!excluirAlvo} onOpenChange={(o) => !o && setExcluirAlvo(null)}>
        <AlertDialogContent className="bg-[#141A22] border-[#2A3441] text-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir anexo</AlertDialogTitle>
            <AlertDialogDescription className="text-gray-400">
              Excluir "{excluirAlvo?.nome}"? O arquivo também será removido do armazenamento.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-[#2A3441] bg-transparent text-gray-300 hover:text-white cursor-pointer">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              ref={setAcaoRef}
              onClick={confirmarExcluir}
              disabled={excluindoId !== null}
              className="bg-[#FF5C5C] hover:bg-[#E04848] text-white font-semibold cursor-pointer"
            >
              {excluindoId !== null ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : null}
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* aviso de conteúdo quando não há nada (mantém o rótulo acessível) */}
      {!temConteudo && (
        <p className="text-xs text-gray-500 flex items-center gap-1.5">
          <Paperclip className="w-3 h-3" /> Nenhum anexo ainda — nota fiscal, documento do veículo,
          foto ou contrato.
        </p>
      )}

      {/* limite documentado para o usuário (não visível quando irrelevante) */}
      {temConteudo && anexos.length + pendentes.length > 0 && (
        <p className="sr-only">Limite de {TAMANHO_MAXIMO_BYTES} bytes por arquivo.</p>
      )}
      {!temConteudo && <AlertCircle className="hidden" aria-hidden="true" />}
    </div>
  )
}
