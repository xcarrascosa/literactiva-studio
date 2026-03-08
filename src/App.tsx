import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ProjectProvider, useProjectStore } from "@/stores/ProjectProvider";
import { ThemeProvider } from "@/stores/ThemeProvider";
import HomePage from "./pages/HomePage";
import WorkspacePage from "./pages/WorkspacePage";

const queryClient = new QueryClient();

function AppContent() {
  const { currentProject } = useProjectStore();
  return currentProject ? <WorkspacePage /> : <HomePage />;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <ProjectProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<AppContent />} />
              <Route path="*" element={<AppContent />} />
            </Routes>
          </BrowserRouter>
        </ProjectProvider>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
