import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from '@/components/ui/card'
import {
  ShieldCheck,
  Lock,
  Mail,
  User,
  Building2,
  ArrowRight,
  Loader2,
  AlertCircle,
} from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'

/**
 * Cadastro público (etapa 1 da comercialização): cria usuário + organização +
 * primeiro financeiro de uma vez (edge function criar-conta-publica) e leva
 * direto ao onboarding de 4 passos.
 */
export default function Cadastro() {
  const navigate = useNavigate()
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [nomeEmpresa, setNomeEmpresa] = useState('')
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [sucesso, setSucesso] = useState(false)

  const mensagensDe = (raw: string): string => {
    const msg = raw ?? ''
    if (/already.*registered|already.*exists|duplicate/i.test(msg))
      return 'Este e-mail já está cadastrado. Faça login ou use outro e-mail.'
    if (/password.*least|senha.*menos|weak.*password|8 characters/i.test(msg))
      return 'A senha deve ter no mínimo 8 caracteres. Escolha uma senha mais forte.'
    if (/rate.?limit|too many/i.test(msg))
      return 'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.'
    if (/invalid.*email|e-mail.*inválido/i.test(msg)) return 'Informe um e-mail válido.'
    return msg || 'Não foi possível concluir o cadastro. Tente novamente.'
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    if (nome.trim().length < 3) {
      setErrorMessage('Informe seu nome completo.')
      return
    }
    if (senha.length < 8) {
      setErrorMessage('A senha deve ter no mínimo 8 caracteres.')
      return
    }
    if (senha !== confirmar) {
      setErrorMessage('As senhas não conferem. Verifique e digite novamente.')
      return
    }
    if (nomeEmpresa.trim().length < 2) {
      setErrorMessage('Informe o nome da empresa/organização.')
      return
    }

    setLoading(true)
    try {
      const resp = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/criar-conta-publica`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string,
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({ nome, email, senha, nomeEmpresa }),
        },
      )
      const json = await resp.json().catch(() => ({}))
      if (!resp.ok) {
        setErrorMessage(mensagensDe(json.error ?? ''))
        return
      }

      // Conta criada: loga direto e vai ao onboarding (sem e-mail de confirmação
      // no caminho — o usuário nasce confirmado via Admin API).
      const { error: loginErr } = await supabase.auth.signInWithPassword({
        email,
        password: senha,
      })
      if (loginErr) {
        setSucesso(true)
        setErrorMessage(
          'Sua conta foi criada! Faça login na tela inicial para começar o onboarding.',
        )
        return
      }
      navigate('/onboarding', { replace: true })
    } catch {
      setErrorMessage('Falha de conexão. Verifique sua internet e tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  const classeCampo =
    'bg-[#0B0F14] border-[#232B36] text-white placeholder-gray-600 focus:border-[#00D68F] focus:ring-[#00D68F]'

  return (
    <div className="min-h-dvh bg-[#0B0F14] flex items-center justify-center p-4 text-[#F1F5F9]">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#141A22] border border-[#232B36] shadow-xl mb-3">
            <ShieldCheck className="w-8 h-8 text-[#00D68F]" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white font-sans">
            Controle de Caixa Multi-Financeiro
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Crie sua conta e comece a organizar o caixa da sua empresa em minutos
          </p>
        </div>

        <Card className="bg-[#141A22] border-[#232B36] shadow-2xl text-white">
          <CardHeader className="space-y-1 pb-4">
            <CardTitle className="text-xl text-white">Criar minha conta</CardTitle>
            <CardDescription className="text-gray-400">
              Em um passo só: sua organização e a primeira empresa ficam prontas
            </CardDescription>
          </CardHeader>

          {sucesso ? (
            <CardContent className="space-y-4">
              <Alert className="bg-[#00D68F]/10 border-[#00D68F]/40 text-[#00D68F]">
                <ShieldCheck className="w-4 h-4 mr-2" />
                <AlertDescription>
                  Conta criada com sucesso! Faça login na tela inicial para começar o onboarding.
                </AlertDescription>
              </Alert>
            </CardContent>
          ) : (
            <form onSubmit={handleSubmit}>
              <CardContent className="space-y-4">
                {errorMessage && (
                  <Alert className="bg-[#FF5C5C]/10 border-[#FF5C5C]/40 text-[#FF5C5C]">
                    <AlertCircle className="w-4 h-4 mr-2" />
                    <AlertDescription>{errorMessage}</AlertDescription>
                  </Alert>
                )}

                <div className="space-y-2">
                  <Label
                    htmlFor="nome"
                    className="text-gray-300 text-xs uppercase tracking-wider font-semibold"
                  >
                    Nome completo
                  </Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                    <Input
                      id="nome"
                      type="text"
                      required
                      autoComplete="name"
                      value={nome}
                      onChange={(e) => setNome(e.target.value)}
                      placeholder="Seu nome"
                      className={`pl-10 ${classeCampo}`}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label
                    htmlFor="email"
                    className="text-gray-300 text-xs uppercase tracking-wider font-semibold"
                  >
                    E-mail
                  </Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                    <Input
                      id="email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="exemplo@empresa.com.br"
                      className={`pl-10 ${classeCampo}`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  <div className="space-y-2">
                    <Label
                      htmlFor="senha"
                      className="text-gray-300 text-xs uppercase tracking-wider font-semibold"
                    >
                      Senha
                    </Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                      <Input
                        id="senha"
                        type="password"
                        required
                        autoComplete="new-password"
                        value={senha}
                        onChange={(e) => setSenha(e.target.value)}
                        placeholder="Mínimo 8 caracteres"
                        className={`pl-10 ${classeCampo}`}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label
                      htmlFor="confirmar"
                      className="text-gray-300 text-xs uppercase tracking-wider font-semibold"
                    >
                      Confirmar senha
                    </Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                      <Input
                        id="confirmar"
                        type="password"
                        required
                        autoComplete="new-password"
                        value={confirmar}
                        onChange={(e) => setConfirmar(e.target.value)}
                        placeholder="Repita a senha"
                        className={`pl-10 ${classeCampo}`}
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label
                    htmlFor="empresa"
                    className="text-gray-300 text-xs uppercase tracking-wider font-semibold"
                  >
                    Nome da empresa
                  </Label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                    <Input
                      id="empresa"
                      type="text"
                      required
                      autoComplete="organization"
                      value={nomeEmpresa}
                      onChange={(e) => setNomeEmpresa(e.target.value)}
                      placeholder="Ex.: Minha Empresa LTDA"
                      className={`pl-10 ${classeCampo}`}
                    />
                  </div>
                </div>
              </CardContent>

              <CardFooter className="flex flex-col gap-3 pt-2">
                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-[#00D68F] hover:bg-[#00B97A] text-[#0B0F14] font-semibold h-11 text-base shadow-lg shadow-[#00D68F]/20 cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Criando sua conta...
                    </>
                  ) : (
                    <>
                      Criar minha conta
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </>
                  )}
                </Button>

                <Link
                  to="/"
                  className="text-xs text-gray-400 hover:text-white transition-colors py-1"
                >
                  Já tem uma conta? Fazer login
                </Link>
              </CardFooter>
            </form>
          )}
        </Card>
      </div>
    </div>
  )
}
