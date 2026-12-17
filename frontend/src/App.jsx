import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Footer from "./components/Footer";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import { AuthProvider } from "./context/AuthContext";
import About from "./pages/About";
import AddSite from "./pages/AddSite";
import Admin from "./pages/Admin";
import AdminEvents from "./pages/AdminEvents";
import AdminQueue from "./pages/AdminQueue";
import Contact from "./pages/Contact";
import Culture from "./pages/Culture";
import CultureDetail from "./pages/CultureDetail";
import CultureForm from "./pages/CultureForm";
import EventDetail from "./pages/EventDetail";
import Events from "./pages/Events";
import Home from "./pages/Home";
import Login from "./pages/Login";
import MapPage from "./pages/MapPage";
import MySubmissions from "./pages/MySubmissions";
import NotFound from "./pages/NotFound";
import Phrasebook from "./pages/Phrasebook";
import Register from "./pages/Register";
import SiteDetail from "./pages/SiteDetail";
import Sites from "./pages/Sites";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-vh-100 d-flex flex-column">
          <Navbar />
          <div className="flex-grow-1">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/sites" element={<Sites />} />
              <Route path="/map" element={<MapPage />} />
              <Route path="/events" element={<Events />} />
              <Route path="/events/:id" element={<EventDetail />} />
              <Route path="/culture" element={<Culture />} />
              <Route
                path="/culture/new"
                element={
                  <ProtectedRoute>
                    <CultureForm />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/culture/:id/edit"
                element={
                  <ProtectedRoute>
                    <CultureForm />
                  </ProtectedRoute>
                }
              />
              <Route path="/culture/:id" element={<CultureDetail />} />
              <Route
                path="/sites/new"
                element={
                  <ProtectedRoute>
                    <AddSite />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/sites/:id/edit"
                element={
                  <ProtectedRoute>
                    <AddSite />
                  </ProtectedRoute>
                }
              />
              <Route path="/sites/:id" element={<SiteDetail />} />
              <Route
                path="/my-submissions"
                element={
                  <ProtectedRoute>
                    <MySubmissions />
                  </ProtectedRoute>
                }
              />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <Admin />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/queue"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <AdminQueue />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/events"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <AdminEvents />
                  </ProtectedRoute>
                }
              />
              <Route path="/feedback" element={<Navigate to="/contact" replace />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/quiz" element={<Navigate to="/" replace />} />
              <Route path="/phrasebook" element={<Phrasebook />} />
              <Route path="/about" element={<About />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </div>
          <Footer />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
