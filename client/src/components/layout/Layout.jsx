export default function Layout({ tabs, activeTab, onTabChange, children }) {
  return (
    <div className="flex h-screen overflow-hidden">
      <aside className="w-64 bg-primary flex flex-col shrink-0">
        <div className="px-6 py-5 border-b border-white/10">
          <div className="text-white font-bold text-base leading-tight">
            Inventory Ageing &<br />Near-Expiry Control Tower
          </div>
          <span className="mt-2 inline-block bg-accent text-white text-[10px] font-semibold px-2 py-0.5 rounded-badge uppercase tracking-wider">
            Beta
          </span>
        </div>

        <nav className="flex-1 py-4 overflow-y-auto">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`w-full text-left flex items-center gap-3 px-6 py-3 text-sm transition-all
                ${activeTab === tab.id
                  ? 'text-white bg-white/10 border-l-4 border-accent font-semibold'
                  : 'text-white/65 hover:text-white/90 hover:bg-white/5 border-l-4 border-transparent'
                }`}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </nav>

        <div className="px-6 py-4 text-white/40 text-xs border-t border-white/10">
          Built by Ekfrazo
        </div>
      </aside>

      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white border-b border-border shadow-sm px-6 py-4 shrink-0">
          <h1 className="text-primary font-semibold text-lg">
            {tabs.find(t => t.id === activeTab)?.label}
          </h1>
        </header>

        <main className="flex-1 overflow-y-auto bg-page p-6">
          {children}
        </main>
      </div>
    </div>
  )
}
