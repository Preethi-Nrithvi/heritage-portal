import { Link } from "react-router-dom";

const FOOTER_LINKS = [
  { to: "/", label: "Home" },
  { to: "/sites", label: "Heritage Sites" },
  { to: "/map", label: "Map" },
  { to: "/events", label: "Festivals & Events" },
  { to: "/culture?type=food", label: "Food" },
  { to: "/culture?type=dance", label: "Dance" },
  { to: "/culture?type=folk_art", label: "Folk arts" },
  { to: "/culture?type=belief", label: "Beliefs" },
  { to: "/phrasebook", label: "Phrasebook" },
  { to: "/contact", label: "Contact" },
  { to: "/about", label: "About" },
];

export default function Footer() {
  return (
    <footer
      className="text-white py-4 mt-5"
      style={{ backgroundColor: "var(--deep-brown)" }}
    >
      <div className="container">
        <div className="row g-4 align-items-start">
          <div className="col-12 col-md-5">
            <h2 className="h5 fw-bold mb-2 text-white">
              Karnataka Heritage Portal
            </h2>
            <p className="mb-2 text-white-50">
              College Community Project
            </p>
            <p className="small mb-0 text-white-50">
              Map data &copy; OpenStreetMap contributors
            </p>
          </div>

          <div className="col-12 col-md-7">
            <h3
              className="h6 fw-semibold text-uppercase mb-2"
              style={{ color: "var(--heritage-gold)" }}
            >
              Explore
            </h3>
            <nav aria-label="Footer navigation">
              <ul className="list-unstyled d-flex flex-wrap gap-3 mb-0">
                {FOOTER_LINKS.map((item) => (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className="text-white text-decoration-none"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>
      </div>
    </footer>
  );
}
