-- Karnataka Heritage Portal — Seed Data: Heritage Categories
-- Bilingual (English & Kannada)

INSERT INTO categories (name_en, name_kn, module) VALUES
    ('Fort', 'ಕೋಟೆ', 'heritage'),
    ('Temple', 'ದೇವಾಲಯ', 'heritage'),
    ('Palace', 'ಅರಮನೆ', 'heritage'),
    ('Cave', 'ಗುಹೆ', 'heritage'),
    ('Monument', 'ಸ್ಮಾರಕ', 'heritage'),
    ('Museum', 'ವಸ್ತುಸಂಗ್ರಹಾಲಯ', 'heritage'),
    ('Archaeological Site', 'ಪುರಾತತ್ವ ಸ್ಥಳ', 'heritage'),
    ('Stepwell / Water Structure', 'ಕಲ್ಯಾಣಿ / ಜಲ ರಚನೆ', 'heritage'),
    ('Natural Heritage', 'ನೈಸರ್ಗಿಕ ಪರಂಪರೆ', 'heritage'),
    ('Heritage Town', 'ಪರಂಪರೆಯ ಪಟ್ಟಣ', 'heritage')
ON CONFLICT (name_en, module) DO NOTHING;
