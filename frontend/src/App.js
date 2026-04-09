import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import HomePage from "@/pages/HomePage";
import EventFormPage from "@/pages/EventFormPage";
import EventDashboard from "@/pages/EventDashboard";
import InvitationPage from "@/pages/InvitationPage";

function App() {
  return (
    <div className="App grain-bg min-h-screen">
      <Toaster position="top-center" richColors />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/event/new" element={<EventFormPage />} />
          <Route path="/event/:eventSlug/edit" element={<EventFormPage />} />
          <Route path="/event/:eventSlug" element={<EventDashboard />} />
          <Route path="/invitacion/:uniqueLink" element={<InvitationPage />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;
