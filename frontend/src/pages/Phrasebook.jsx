import { useEffect, useMemo, useRef, useState } from "react";
import PHRASES, { PHRASE_CATEGORIES } from "../data/phrases";

function findKannadaVoice() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return null;
  }
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((voice) => {
      const normalized = (voice.lang || "").replace("_", "-").toLowerCase();
      return normalized === "kn-in" || normalized.startsWith("kn-in-");
    }) || null
  );
}

export default function Phrasebook() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [copiedPhrase, setCopiedPhrase] = useState(null);
  const [kannadaVoice, setKannadaVoice] = useState(() => findKannadaVoice());
  const copyTimerRef = useRef(null);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return undefined;
    }

    const updateVoice = () => {
      setKannadaVoice(findKannadaVoice());
    };

    updateVoice();
    window.speechSynthesis.addEventListener("voiceschanged", updateVoice);

    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", updateVoice);
      window.speechSynthesis.cancel();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const filteredPhrases = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return PHRASES.filter((phrase) => {
      const matchesCategory =
        selectedCategory === "All" || phrase.category === selectedCategory;
      if (!matchesCategory) {
        return false;
      }

      if (!query) {
        return true;
      }

      return (
        phrase.english.toLowerCase().includes(query) ||
        phrase.kannada.includes(searchQuery.trim()) ||
        phrase.reading.toLowerCase().includes(query)
      );
    });
  }, [searchQuery, selectedCategory]);

  const handleClear = () => {
    setSearchQuery("");
    setSelectedCategory("All");
  };

  const handleCopy = async (kannadaText) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(kannadaText);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = kannadaText;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }

      setCopiedPhrase(kannadaText);
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        setCopiedPhrase(null);
      }, 2000);
    } catch {
      // Ignore clipboard permission errors without blocking the page.
    }
  };

  const handlePlay = (kannadaText) => {
    if (!kannadaVoice || !("speechSynthesis" in window)) {
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(kannadaText);
    utterance.voice = kannadaVoice;
    utterance.lang = "kn-IN";
    window.speechSynthesis.speak(utterance);
  };

  return (
    <main className="container py-4 py-md-5">
      <section className="mb-4">
        <h1 className="heritage-heading mb-2">Kannada Phrasebook</h1>
        <p className="mb-0" style={{ color: "var(--body-text)" }}>
          Everyday Kannada phrases for travellers visiting Karnataka.
        </p>
      </section>

      <section className="heritage-card p-3 p-md-4 mb-4">
        <div className="mb-3">
          <label
            htmlFor="phrasebook-search"
            className="form-label fw-semibold"
            style={{ color: "var(--deep-brown)" }}
          >
            Search phrases
          </label>
          <input
            id="phrasebook-search"
            type="search"
            className="form-control heritage-input"
            placeholder="Search by English, Kannada, or pronunciation..."
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
          />
        </div>

        <div
          className="d-flex flex-wrap gap-2"
          role="group"
          aria-label="Filter phrases by category"
        >
          {PHRASE_CATEGORIES.map((category) => {
            const isActive = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                aria-pressed={isActive}
                className={`btn ${
                  isActive ? "heritage-btn-primary" : "heritage-btn-secondary"
                }`}
                style={{ fontSize: "14px", padding: "0.4rem 0.85rem" }}
                onClick={() => setSelectedCategory(category)}
              >
                {category}
              </button>
            );
          })}
        </div>
      </section>

      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <p
          className="mb-0 fw-semibold"
          style={{ fontSize: "14px", color: "var(--deep-brown)" }}
          aria-live="polite"
        >
          {filteredPhrases.length}{" "}
          {filteredPhrases.length === 1 ? "phrase" : "phrases"} found
        </p>

        {!kannadaVoice && (
          <p
            className="mb-0"
            style={{ fontSize: "14px", color: "var(--body-text)" }}
          >
            Audio is not available on this device.
          </p>
        )}
      </div>

      {filteredPhrases.length === 0 ? (
        <section className="heritage-card p-4 text-center mb-4">
          <h2
            className="mb-2"
            style={{
              fontSize: "20px",
              fontWeight: 700,
              color: "var(--deep-brown)",
            }}
          >
            No phrases found
          </h2>
          <p className="mb-3" style={{ color: "var(--body-text)" }}>
            Try another word or reset your category filter.
          </p>
          <button
            type="button"
            className="btn heritage-btn-primary"
            onClick={handleClear}
          >
            Clear
          </button>
        </section>
      ) : (
        <div className="row g-3 mb-4">
          {filteredPhrases.map((phrase) => {
            const isCopied = copiedPhrase === phrase.kannada;
            return (
              <div
                key={`${phrase.category}-${phrase.english}`}
                className="col-12 col-md-6 col-lg-4"
              >
                <article className="heritage-card p-3 p-md-4 h-100 d-flex flex-column justify-content-between">
                  <div>
                    <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                      <h2
                        className="mb-0"
                        style={{
                          fontSize: "18px",
                          fontWeight: 700,
                          lineHeight: 1.2,
                          color: "var(--deep-brown)",
                        }}
                      >
                        {phrase.english}
                      </h2>
                      <span
                        className="badge flex-shrink-0"
                        style={{
                          backgroundColor: "var(--heritage-gold)",
                          color: "var(--deep-brown)",
                          fontSize: "12px",
                          fontWeight: 600,
                        }}
                      >
                        {phrase.category}
                      </span>
                    </div>

                    <p
                      lang="kn"
                      className="kannada-text mb-1"
                      style={{
                        fontSize: "24px",
                        fontWeight: 600,
                        color: "var(--heritage-maroon)",
                        wordBreak: "break-word",
                      }}
                    >
                      {phrase.kannada}
                    </p>

                    <p
                      className="mb-0"
                      style={{ fontSize: "14px", color: "var(--body-text)" }}
                    >
                      {phrase.reading}
                    </p>
                  </div>

                  <div className="d-flex flex-wrap gap-2 mt-3">
                    <button
                      type="button"
                      className="btn heritage-btn-secondary"
                      style={{ fontSize: "14px", padding: "0.35rem 0.85rem" }}
                      onClick={() => handleCopy(phrase.kannada)}
                    >
                      {isCopied ? "Copied" : "Copy"}
                    </button>

                    {kannadaVoice && (
                      <button
                        type="button"
                        className="btn heritage-btn-primary"
                        style={{ fontSize: "14px", padding: "0.35rem 0.85rem" }}
                        onClick={() => handlePlay(phrase.kannada)}
                      >
                        Play
                      </button>
                    )}
                  </div>
                </article>
              </div>
            );
          })}
        </div>
      )}

      <p
        className="mb-0 text-center"
        style={{ fontSize: "14px", color: "var(--body-text)" }}
      >
        Check pronunciation with a local speaker.
      </p>
    </main>
  );
}
