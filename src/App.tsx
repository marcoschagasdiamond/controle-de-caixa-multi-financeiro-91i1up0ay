import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom'
import { AuthProvider } from '@/hooks/use-auth'
import { Toaster } from '@/components/ui/toaster'
import Layout from '@/components/Layout'
import Index from '@/pages/Index'
import Onboarding from '@/pages/Onboarding'
import LancamentosPage from '@/pages/Lancamentos'
import ConciliacaoPage from '@/pages/Conciliacao'
import FluxoCaixaPage from '@/pages/FluxoCaixa'
import BudgetPage from '@/pages/Budget'
import NecessidadeCaixaPage from '@/pages/NecessidadeCaixa'
import MutuosPage from '@/pages/Mutuos'
import PatrimonioPage from '@/pages/Patrimonio'
import FechamentoPage from '@/pages/Fechamento'
import ConfiguracoesPage from '@/pages/Configuracoes'
import ComparativoAnualPage from '@/pages/ComparativoAnual'
import RelatorioPessoaPage from '@/pages/RelatorioPessoa'
import RelatoriosPage from '@/pages/Relatorios'
import DREPage from '@/pages/DRE'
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
      { path: 'fluxo-caixa', element: <FluxoCaixaPage /> },
      { path: 'budget', element: <BudgetPage /> },
      { path: 'necessidade-caixa', element: <NecessidadeCaixaPage /> },
      { path: 'mutuos', element: <MutuosPage /> },
      { path: 'patrimonio', element: <PatrimonioPage /> },
      { path: 'fechamento', element: <FechamentoPage /> },
      { path: 'comparativo-anual', element: <ComparativoAnualPage /> },
      { path: 'dre', element: <DREPage /> },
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
