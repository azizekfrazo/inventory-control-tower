import { useState } from 'react'
import Layout from './components/layout/Layout'
import Dashboard from './pages/Dashboard'
import BatchIntelligence from './pages/BatchIntelligence'
import StockistRiskProfiler from './pages/StockistRiskProfiler'
import RegionalSummary from './pages/RegionalSummary'
import GeoInventory from './pages/GeoInventory'
import AiAssistant from './pages/AiAssistant'

const TABS = [
  { id: 'dashboard', label: 'Dashboard',              icon: '📊' },
  { id: 'batch',     label: 'Batch Intelligence',     icon: '🔬' },
  { id: 'stockist',  label: 'Stockist Risk Profiler', icon: '🏪' },
  { id: 'regional',  label: 'Regional Summary',       icon: '🗺️'  },
  { id: 'geo',       label: 'Geo Inventory',          icon: '📍' },
  { id: 'ai',        label: 'AI Assistant',           icon: '🤖' },
]

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard')

  const renderPage = () => {
    switch (activeTab) {
      case 'dashboard': return <Dashboard />
      case 'batch':     return <BatchIntelligence />
      case 'stockist':  return <StockistRiskProfiler />
      case 'regional':  return <RegionalSummary />
      case 'geo':       return <GeoInventory />
      case 'ai':        return <AiAssistant />
      default:          return <Dashboard />
    }
  }

  return (
    <Layout tabs={TABS} activeTab={activeTab} onTabChange={setActiveTab}>
      {renderPage()}
    </Layout>
  )
}
