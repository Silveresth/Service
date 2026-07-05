---
name: Service Market
description: Plateforme de services de proximité au Togo
colors:
  primary: "#0284c7"
  primary-dark: "#0369a1"
  primary-light: "#e0f2fe"
  secondary: "#0c2340"
  accent: "#fb7185"
  text-dark: "#0c2340"
  text-muted: "#64748b"
  border-color: "#bae6fd"
typography:
  display:
    fontFamily: "Plus Jakarta Sans, sans-serif"
    fontSize: "clamp(2.2rem, 5vw, 3.4rem)"
    fontWeight: 900
    lineHeight: 1.15
  body:
    fontFamily: "Plus Jakarta Sans, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
rounded:
  sm: "8px"
  md: "12px"
  lg: "18px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "#ffffff"
    rounded: "{rounded.md}"
    padding: "14px 32px"
---

# Design System: Service Market

## 1. Overview

**Creative North Star: "The Trustworthy Local Helper"**

Service Market is a clean, premium, and trustworthy marketplace for booking local service providers in Togo. The design focuses on high legibility, mobile responsiveness, and intuitive navigation. It avoids aggressive, neon-drenched AI gradients, and focuses instead on deep corporate blues, reliable sky-blue highlights, and reassuring emerald tones for positive states.

### Key Characteristics:
- Clean and readable typography using 'Plus Jakarta Sans'.
- Solid color accents rather than noisy gradients.
- Direct, clear spatial relationships with balanced padding.

## 2. Colors

The palette is composed of solid corporate blues representing authority and reliability, with sky blue accents for interactive elements.

### Primary
- **Togo Sky Blue** (#0284c7): Used for main call-to-actions, focus states, and primary highlights.
- **Deep Navy** (#0c2340): Used for text headers, dark backgrounds, and containers that represent authority.

### Neutral
- **Off-White Background** (#f0f8ff / #f8fafc): Used to keep the interface light and clean.
- **Muted Slate** (#64748b): Used for supporting copy, secondary information, and borders.

## 3. Typography

**Display Font:** Plus Jakarta Sans
**Body Font:** Plus Jakarta Sans

### Hierarchy
- **Display** (Bold 900, clamp(2.2rem, 5vw, 3.4rem), 1.15): Used for main hero headers.
- **Headline** (Bold 800, clamp(1.6rem, 3vw, 2.2rem), 1.2): Used for major section titles.
- **Title** (Bold 700, 1.15rem, 1.3): Used for cards and sub-steps.
- **Body** (Regular 400, 1rem, 1.6): Used for description text, paragraphs, and detail items.
- **Label** (Bold 700, 0.82rem, normal): Used for buttons, tags, status indicators.

## 4. Elevation

The system uses flat design with subtle card shadows to define interactive boundaries. Large, blurry shadows are avoided.

### Shadow Vocabulary
- **Card Rest** (`0 4px 20px rgba(2,132,199,0.07)`): Used on list items, cards, and interactive forms at rest.
- **Card Hover** (`0 8px 30px rgba(2,132,199,0.18)`): Used on hover states to show elevational changes.

## 5. Components

### Buttons
- **Shape:** Rounded corners (12px to 14px)
- **Primary:** Togo Sky Blue background with white text, providing clear tap targets.
- **Secondary:** Outlined with subtle borders and clear hover interactions.

### Cards
- **Shape:** Rounded corners (12px to 20px)
- **Layout:** Balanced vertical padding with clear hierarchy between image, header, and footer.

## 6. Do's and Don'ts

### Do's:
- Use solid colors for text and badges to ensure readable contrast.
- Keep line lengths under 75ch.
- Ensure all interactive elements have hover and focus states.

### Don'ts:
- Do not use gradient text (`background-clip: text`) on headings.
- Do not pair 1px borders with large shadows (>16px).
- Avoid neon purple/indigo search backgrounds that make the product look like a generic AI wrapper.
