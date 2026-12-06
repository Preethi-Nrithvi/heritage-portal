import {
  FEEDBACK_FORM_EMBED_URL,
  FEEDBACK_FORM_URL,
} from "../config/links";

export default function Contact() {
  return (
    <main className="container py-4 py-md-5">
      <div className="mb-4">
        <h1 className="heritage-heading mb-2">Contact &amp; Feedback</h1>
        <p className="mb-0">
          Reach out to heritage authorities, contact the project team, or share
          your feedback to help improve the Karnataka Heritage Portal.
        </p>
      </div>

      {/* Contact Details */}
      <section className="mb-5" aria-labelledby="contact-details-heading">
        <h2
          id="contact-details-heading"
          className="h4 fw-bold mb-3"
          style={{ color: "var(--deep-brown)" }}
        >
          Helpful Contacts
        </h2>

        <div className="row g-3 g-md-4">
          <div className="col-12 col-md-4">
            <article className="heritage-card h-100 p-3 p-sm-4 d-flex flex-column">
              <h3
                className="h5 fw-bold mb-3"
                style={{ color: "var(--deep-brown)" }}
              >
                Karnataka Tourism
              </h3>
              <p className="mb-2">
                Commissioner&apos;s Office, Department of Tourism, 5th Floor,
                Indhana Bhavan, Race Course Road, Bengaluru - 560 009.
              </p>
              <p className="mb-2">
                <span className="fw-semibold">Phone:</span>{" "}
                <a href="tel:+918022352828" className="heritage-link text-break">
                  +91-80-2235-2828
                </a>
              </p>
              <p className="mb-2">
                <span className="fw-semibold">Website:</span>{" "}
                <a
                  href="https://www.karnatakatourism.org"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="heritage-link text-break"
                >
                  https://www.karnatakatourism.org
                </a>
              </p>
              <p className="mb-2">
                <span className="fw-semibold">Tourism Police:</span>{" "}
                <a href="tel:9448588866" className="heritage-link text-break">
                  9448588866
                </a>
              </p>
              <p className="mb-0">
                <span className="fw-semibold">Emergency:</span> Police 100,
                Ambulance 102 or 108.
              </p>
            </article>
          </div>

          <div className="col-12 col-md-4">
            <article className="heritage-card h-100 p-3 p-sm-4 d-flex flex-column">
              <h3
                className="h5 fw-bold mb-3"
                style={{ color: "var(--deep-brown)" }}
              >
                ASI Bengaluru Circle
              </h3>
              <p className="mb-2">
                Bengaluru Kendriya Sadan, 5th Floor, F Wing, Koramangala,
                Bengaluru - 560 034.
              </p>
              <p className="mb-2">
                <span className="fw-semibold">Email:</span>{" "}
                <a
                  href="mailto:circlebangalore.asi@gov.in"
                  className="heritage-link text-break"
                >
                  circlebangalore.asi@gov.in
                </a>
              </p>
              <p className="mb-0">
                <span className="fw-semibold">Website:</span>{" "}
                <a
                  href="https://asi.nic.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="heritage-link text-break"
                >
                  https://asi.nic.in
                </a>
              </p>
            </article>
          </div>

          <div className="col-12 col-md-4">
            <article className="heritage-card h-100 p-3 p-sm-4 d-flex flex-column">
              <h3
                className="h5 fw-bold mb-3"
                style={{ color: "var(--deep-brown)" }}
              >
                Project contact
              </h3>
              <p className="mb-0">
                <a
                  href="mailto:preethi.nrithvi@gmail.com"
                  className="heritage-link text-break"
                >
                  preethi.nrithvi@gmail.com
                </a>
              </p>
            </article>
          </div>
        </div>

        <p className="small text-muted mt-3 mb-0">
          Contact details taken from the official websites of Karnataka Tourism
          and the Archaeological Survey of India.
        </p>
      </section>

      {/* Send us your feedback */}
      <section
        className="heritage-card p-3 p-sm-4 p-md-5"
        aria-labelledby="feedback-section-heading"
      >
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
          <div>
            <h2
              id="feedback-section-heading"
              className="h4 fw-bold mb-1"
              style={{ color: "var(--deep-brown)" }}
            >
              Send us your feedback
            </h2>
            <p className="mb-0">
              Share suggestions, report corrections, or tell us how we can make
              this portal more helpful.
            </p>
          </div>

          <a
            href={FEEDBACK_FORM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn heritage-btn-primary align-self-start align-self-md-center flex-shrink-0"
          >
            Open Feedback Form
          </a>
        </div>

        <div
          className="w-100 overflow-hidden rounded-3"
          style={{ border: "1px solid var(--border-gray)" }}
        >
          <iframe
            src={FEEDBACK_FORM_EMBED_URL}
            title="Karnataka Heritage Portal Feedback Form"
            className="w-100 d-block"
            style={{ height: "800px", border: 0 }}
            loading="lazy"
          >
            Loading feedback form...
          </iframe>
        </div>

        <p className="small mt-3 mb-0">
          If the embedded form does not load,{" "}
          <a
            href={FEEDBACK_FORM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="heritage-link"
          >
            open the feedback form in a new tab
          </a>
          .
        </p>
      </section>
    </main>
  );
}
