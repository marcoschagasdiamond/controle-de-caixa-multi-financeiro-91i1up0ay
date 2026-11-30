import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom'
import { AuthProvider } from '@/hooks/use-auth'
import { Toaster } from '@/components/ui/toaster'
import Layout from '@/components/Layout'
import Index from '@/pages/Index'
import Onboarding from '@/pages/Onboarding'
import LancamentosPage from '@/pages/Lancamentos'
import ConciliacaoPage from '@/pages/Conciliacao'
import PainelGerencialPage from '@/pages/PainelGerencial'
import MutuosPage from '@/pages/Mutuos'
import FechamentoPage from '@/pages/Fechamento'
import ConfiguracoesPage from '@/pages/Configuracoes'
import RelatorioPessoaPage from '@/pages/RelatorioPessoa'
import RelatoriosPage from '@/pages/Relatorios'
import NotFound from '@/pages/NotFound'
import Cadastro from '@/pages/Cadastro'
import OrganizacoesPage from '@/pages/Organizacoes'

const router = createBrowserRouter([
  {
    path: '/cadastro',
    element: <Cadastro />,
  },
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <Index /> },
      { path: 'onboarding', element: <Onboarding /> },
      { path: 'lancamentos', element: <LancamentosPage /> },
      { path: 'conciliacao', element: <ConciliacaoPage /> },
      { path: 'painel-gerencial', element: <PainelGerencialPage /> },
      // Entradas antigas agora são abas do Painel Gerencial (links antigos continuam funcionando)
      { path: 'fluxo-caixa', element: <Navigate to="/painel-gerencial?tab=fluxo-caixa" replace /> },
      { path: 'budget', element: <Navigate to="/painel-gerencial?tab=budget" replace /> },
      {
        path: 'necessidade-caixa',
        element: <Navigate to="/painel-gerencial?tab=necessidade-caixa" replace />,
      },
      { path: 'mutuos', element: <MutuosPage /> },
      { path: 'patrimonio', element: <Navigate to="/painel-gerencial?tab=patrimonio" replace /> },
      { path: 'fechamento', element: <FechamentoPage /> },
      {
        path: 'comparativo-anual',
        element: <Navigate to="/painel-gerencial?tab=comparativo-anual" replace />,
      },
      { path: 'dre', element: <Navigate to="/painel-gerencial?tab=dre" replace /> },
      { path: 'extrato-favorecido', element: <RelatorioPessoaPage /> },
      { path: 'relatorios', element: <RelatoriosPage /> },
      { path: 'relatorio-pessoa', element: <Navigate to="/extrato-favorecido" replace /> },
      { path: 'configuracoes', element: <ConfiguracoesPage /> },
      { path: 'organizacoes', element: <OrganizacoesPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
])

export default function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
      <Toaster />
    </AuthProvider>
  )
}
