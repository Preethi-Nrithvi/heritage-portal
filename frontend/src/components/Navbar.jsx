import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const NAV_LINKS = [
  { to: "/", label: "Home" },
  { to: "/sites", label: "Heritage Sites" },
  { to: "/map", label: "Map" },
  { to: "/phrasebook", label: "Phrasebook" },
  { to: "/contact", label: "Contact" },
  { to: "/about", label: "About" },
];

const CULTURE_DROPDOWN_ITEMS = [
  { to: "/events", label: "Festivals & Events", matchType: "events" },
  { to: "/culture?type=food", label: "Food", matchType: "food" },
  { to: "/culture?type=dance", label: "Dance", matchType: "dance" },
  { to: "/culture?type=folk_art", label: "Folk arts", matchType: "folk_art" },
  { to: "/culture?type=belief", label: "Beliefs", matchType: "belief" },
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [cultureOpen, setCultureOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const dropdownRef = useRef(null);
  const toggleBtnRef = useRef(null);

  const currentType = new URLSearchParams(location.search).get("type");
  const isCultureSectionActive =
    location.pathname.startsWith("/events") ||
    location.pathname.startsWith("/culture");

  function isDropdownItemActive(item) {
    if (item.matchType === "events") {
      return location.pathname.startsWith("/events");
    }
    return (
      location.pathname === "/culture" && currentType === item.matchType
    );
  }

  useEffect(() => {
    setCultureOpen(false);
    setMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!cultureOpen) return undefined;

    function handleOutsideClick(event) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target)
      ) {
        setCultureOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setCultureOpen(false);
        toggleBtnRef.current?.focus();
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [cultureOpen]);

  function handleLogout() {
    logout();
    setCultureOpen(false);
    setMenuOpen(false);
    navigate("/login");
  }

  return (
    <nav className="navbar navbar-expand-xxl navbar-dark heritage-navbar">
      <div className="container">
        <Link
          className="navbar-brand fw-bold text-white"
          to="/"
          onClick={() => {
            setCultureOpen(false);
            setMenuOpen(false);
          }}
        >
          Karnataka Heritage Portal
        </Link>

        <button
          className="navbar-toggler"
          type="button"
          aria-controls="mainNavbar"
          aria-expanded={menuOpen}
          aria-label="Toggle navigation"
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          <span className="navbar-toggler-icon" />
        </button>

        <div
          className={`collapse navbar-collapse${menuOpen ? " show" : ""}`}
          id="mainNavbar"
        >
          <ul className="navbar-nav ms-auto align-items-xxl-center mb-2 mb-xxl-0">
            {NAV_LINKS.slice(0, 3).map((item) => (
              <li className="nav-item" key={item.to}>
                <Link
                  className="nav-link text-white"
                  to={item.to}
                  onClick={() => setMenuOpen(false)}
                >
                  {item.label}
                </Link>
              </li>
            ))}

            <li
              className={`nav-item dropdown${cultureOpen ? " show" : ""}`}
              ref={dropdownRef}
            >
              <button
                ref={toggleBtnRef}
                type="button"
                className={`nav-link dropdown-toggle btn btn-link text-decoration-none${
                  isCultureSectionActive ? " fw-semibold" : " text-white"
                }`}
                style={
                  isCultureSectionActive
                    ? { color: "var(--heritage-gold)" }
                    : undefined
                }
                aria-expanded={cultureOpen}
                aria-haspopup="true"
                onClick={() => setCultureOpen((prev) => !prev)}
              >
                Culture &amp; Food
              </button>

              <ul
                className={`dropdown-menu heritage-dropdown-menu${
                  cultureOpen ? " show" : ""
                }`}
              >
                {CULTURE_DROPDOWN_ITEMS.map((item) => {
                  const active = isDropdownItemActive(item);
                  return (
                    <li key={item.to}>
                      <Link
                        className={`dropdown-item${
                          active ? " active fw-semibold" : ""
                        }`}
                        to={item.to}
                        aria-current={active ? "page" : undefined}
                        onClick={() => {
                          setCultureOpen(false);
                          setMenuOpen(false);
                        }}
                      >
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </li>

            {NAV_LINKS.slice(3).map((item) => (
              <li className="nav-item" key={item.to}>
                <Link
                  className="nav-link text-white"
                  to={item.to}
                  onClick={() => setMenuOpen(false)}
                >
                  {item.label}
                </Link>
              </li>
            ))}

            {user?.role === "admin" && (
              <li className="nav-item">
                <Link
                  className="nav-link fw-semibold"
                  style={{ color: "var(--heritage-gold)" }}
                  to="/admin"
                  onClick={() => setMenuOpen(false)}
                >
                  Admin
                </Link>
              </li>
            )}

            {user ? (
              <>
                <li className="nav-item">
                  <Link
                    className="nav-link text-white"
                    to="/sites/new"
                    onClick={() => setMenuOpen(false)}
                  >
                    Add Site
                  </Link>
                </li>
                <li className="nav-item">
                  <Link
                    className="nav-link text-white"
                    to="/my-submissions"
                    onClick={() => setMenuOpen(false)}
                  >
                    My Submissions
                  </Link>
                </li>
                <li className="nav-item ms-xxl-2">
                  <span className="nav-link text-white-50">
                    {user.name} ({user.role})
                  </span>
                </li>
                <li className="nav-item ms-xxl-2 mt-2 mt-xxl-0">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-light"
                    onClick={handleLogout}
                  >
                    Logout
                  </button>
                </li>
              </>
            ) : (
              <>
                <li className="nav-item ms-xxl-2">
                  <Link
                    className="nav-link text-white"
                    to="/login"
                    onClick={() => setMenuOpen(false)}
                  >
                    Login
                  </Link>
                </li>
                <li className="nav-item ms-xxl-1 mt-2 mt-xxl-0">
                  <Link
                    className="btn btn-sm"
                    style={{
                      backgroundColor: "var(--heritage-gold)",
                      color: "#3B2A20",
                      fontWeight: 600,
                    }}
                    to="/register"
                    onClick={() => setMenuOpen(false)}
                  >
                    Register
                  </Link>
                </li>
              </>
            )}
          </ul>
        </div>
      </div>
    </nav>
  );
}
