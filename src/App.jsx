import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import Launcher from "./pages/Launcher.jsx";
import BoardPage from "./pages/Board.jsx";
import HQ from "./pages/HQ.jsx";
import { MockBadge } from "./components/ui.jsx";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/board.css";
import "./styles/hq.css";
import "./styles/launcher.css";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Launcher />} />
        <Route path="/board" element={<BoardPage />} />
        <Route path="/hq" element={<HQ />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <MockBadge />
    </BrowserRouter>
  );
}
