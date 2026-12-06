const AUDIENCE_GROUPS = [
  {
    title: "Residents",
    description:
      "Document local monuments, oral traditions, and neighborhood landmarks.",
  },
  {
    title: "Custodians",
    description:
      "Share verified history, stewardship notes, and site records.",
  },
  {
    title: "Teachers",
    description:
      "Use reliable, region-wise heritage material for classroom learning.",
  },
  {
    title: "Students",
    description:
      "Explore documented sites, stories, and cultural events across Karnataka.",
  },
  {
    title: "Tourists",
    description:
      "Discover heritage places and plan respectful, informed visits.",
  },
];

const CONTRIBUTION_STEPS = [
  {
    step: "1. Register",
    description: "Create an account on the Karnataka Heritage Portal.",
  },
  {
    step: "2. Submit",
    description:
      "Share details, photos, or stories about a heritage site or tradition.",
  },
  {
    step: "3. Admin reviews",
    description:
      "An administrator checks the submission for accuracy and sources.",
  },
  {
    step: "4. Published",
    description:
      "Approved entries appear on the public portal for everyone to read.",
  },
];

export default function About() {
  return (
    <main className="container py-4 py-md-5">
      <div className="mb-4">
        <h1 className="heritage-heading mb-2">
          About Karnataka Heritage Portal
        </h1>
        <p className="mb-0">
          A shared digital space to preserve, verify, and celebrate
          Karnataka&apos;s cultural and architectural heritage.
        </p>
      </div>

      {/* Purpose and Problem */}
      <section className="row g-3 g-md-4 mb-4" aria-label="Purpose and problem">
        <div className="col-12 col-md-6">
          <article className="heritage-card h-100 p-3 p-sm-4">
            <h2
              className="h4 fw-bold mb-2"
              style={{ color: "var(--deep-brown)" }}
            >
              Our Purpose
            </h2>
            <p className="mb-0">
              The Heritage Portal brings together verified information,
              photographs, and community stories about monuments, traditions,
              and historic sites across Karnataka in one welcoming place.
            </p>
          </article>
        </div>

        <div className="col-12 col-md-6">
          <article className="heritage-card h-100 p-3 p-sm-4">
            <h2
              className="h4 fw-bold mb-2"
              style={{ color: "var(--deep-brown)" }}
            >
              The Problem We Solve
            </h2>
            <p className="mb-0">
              Heritage information is scattered across different sources, and
              old records get lost over time. Collecting and reviewing records
              in one portal helps keep local history accessible for future
              generations.
            </p>
          </article>
        </div>
      </section>

      {/* Who it is for */}
      <section
        className="heritage-card p-3 p-sm-4 mb-4"
        aria-labelledby="about-audience-heading"
      >
        <h2
          id="about-audience-heading"
          className="h4 fw-bold mb-3"
          style={{ color: "var(--deep-brown)" }}
        >
          Who It Is For
        </h2>
        <div className="row g-3">
          {AUDIENCE_GROUPS.map((group) => (
            <div className="col-12 col-sm-6 col-lg-4" key={group.title}>
              <div
                className="h-100 p-3 rounded-3"
                style={{
                  backgroundColor: "var(--cream-bg)",
                  border: "1px solid var(--border-gray)",
                }}
              >
                <h3
                  className="h5 fw-bold mb-1"
                  style={{ color: "var(--heritage-maroon)" }}
                >
                  {group.title}
                </h3>
                <p className="mb-0">{group.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* How contributions work */}
      <section
        className="heritage-card p-3 p-sm-4"
        aria-labelledby="about-contributions-heading"
      >
        <h2
          id="about-contributions-heading"
          className="h4 fw-bold mb-3"
          style={{ color: "var(--deep-brown)" }}
        >
          How Contributions Work
        </h2>
        <div className="row g-3">
          {CONTRIBUTION_STEPS.map((item) => (
            <div className="col-12 col-sm-6 col-lg-3" key={item.step}>
              <div
                className="h-100 p-3 rounded-3"
                style={{
                  backgroundColor: "var(--cream-bg)",
                  border: "1px solid var(--border-gray)",
                }}
              >
                <h3
                  className="h5 fw-bold mb-1"
                  style={{ color: "var(--heritage-maroon)" }}
                >
                  {item.step}
                </h3>
                <p className="mb-0">{item.description}</p>
              </div>
            </div>
          ))}
        </div>
        <p className="small text-muted mt-3 mb-0">
          Built by Preethi M, Rachana R and Sanjana L.
        </p>
      </section>
    </main>
  );
}
