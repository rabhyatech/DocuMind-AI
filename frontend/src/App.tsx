import { motion } from "framer-motion";
import { FileText } from "lucide-react";

function App() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-100">
      <motion.div
        className="flex items-center gap-3"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <FileText aria-hidden="true" className="size-8 text-sky-300" />
        <h1 className="text-3xl font-semibold tracking-tight">DocuMind AI</h1>
      </motion.div>
    </main>
  );
}

export default App;
