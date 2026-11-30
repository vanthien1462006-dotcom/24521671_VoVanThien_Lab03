import { DeveloperCard } from './components/DeveloperCard.jsx'
import { ScientistDirectory } from './components/ScientistDirectory.jsx'
import { PubgMatchTelemetry } from './components/PubgMatchTelemetry.jsx'
import { DrumMachine } from './homeworks/DrumMachine/DrumMachine.jsx'
import { GrandPiano88 } from './homeworks/GrandPiano88/GrandPiano88.jsx'
import { KraftonPubgVnArena } from './homeworks/KraftonPubgVnArena/KraftonPubgVnArena.jsx'
import { SituationshipAnalyzer } from './homeworks/BonusSituationship/SituationshipAnalyzer.jsx'
import { SiteHeader } from './shell/SiteHeader.jsx'
import { useHashView } from './shell/useHashView.js'
import { AppProvider } from './context/AppProvider.jsx'
import { EvidenceDashboard } from './components/EvidenceDashboard.jsx'
import { evidenceClips } from './data/evidenceClips.js'
import { initialAppState } from './context/appReducer.js'

function CurrentView({ view }) {
  if (view === 'lab5') {
    return (
      <AppProvider initialState={{ ...initialAppState, activeTab: 'evidence', evidenceList: evidenceClips }}>
        <EvidenceDashboard />
      </AppProvider>
    )
  }
  if (view === 'hw1') return <DrumMachine />
  if (view === 'hw2') return <GrandPiano88 />
  if (view === 'hw3') return <KraftonPubgVnArena />
  if (view === 'bonus') return <SituationshipAnalyzer />
  return (
    <>
      <DeveloperCard />
      <ScientistDirectory />
      <PubgMatchTelemetry />
    </>
  )
}

export function App() {
  const view = useHashView()
  return (
    <>
      <SiteHeader view={view} />
      <main>
        <CurrentView view={view} />
      </main>
    </>
  )
}
