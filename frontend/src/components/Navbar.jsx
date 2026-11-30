import { useState } from "react";
import { Link } from "react-router-dom";

const NAV_LINKS = [
  { to: "/", label: "Home" },
  { to: "/phrasebook", label: "Phrasebook" },
  { to: "/quiz", label: "Quiz" },
  { to: "/feedback", label: "Feedback" },
  { to: "/contact", label: "Contact" },
  { to: "/about", label: "About" },
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <nav className="navbar navbar-expand-md navbar-dark heritage-navbar">
      <div className="container">
        <Link
          className="navbar-brand fw-bold text-white"
          to="/"
          onClick={() => setMenuOpen(false)}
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
          <ul className="navbar-nav ms-auto mb-2 mb-md-0">
            {NAV_LINKS.map((item) => (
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
          </ul>
        </div>
      </div>
    </nav>
  );
}
