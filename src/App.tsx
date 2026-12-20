import { Button } from '@wefaber/ui'

export default function App() {
  return (
    <main className="min-h-dvh bg-bg p-gutter text-text">
      <h1 className="text-h1 font-semibold">Hola.</h1>
      <p className="mt-2 text-body text-muted">
        Editá src/App.tsx para empezar.
      </p>
      <div className="mt-6">
        <Button variant="primary">Empezar</Button>
      </div>
    </main>
  )
}
