# Design System: Neo-Retro / Dimensional Pixel Art (v2)

Ce document définit les principes visuels et techniques du style "Neo-Retro 8-bit", mis à jour pour une ambiance plus douce et authentique.

## 1. Philosophie Visuelle

*   **Tactilité Numérique** : Les éléments semblent "physiques" et découpés.
*   **Palette Adoucie** : Des tons pastels sur fond sombre, moins agressifs que le néon pur.
*   **Authenticité Pixel** : Respect d'une grille implicite. Pas de flou, pas d'arrondi.
*   **Motion Rigide** : Pas de transitions fluides ("tweens"). Les changements d'état sont instantanés (ON/OFF) ou saccadés (frame-by-frame) pour rappeler les limitations hardware des 8-bits.

## 2. Palette de Couleurs (Refined)

### Surfaces
*   **Fond Principal** : `#150a24` (Deep Deep Purple) ou `#0a0a0a` (Soft Black)
*   **Cartes / Conteneurs** : `#fff0f5` (Lavender Blush) ou `#eaeaea` (Light Grey)

### Accents (Muted Retro)
*   **Primary** : `#9d5ae4` (Retro Violet)
*   **Secondary** : `#72c6ed` (Soft Cyan)
*   **Highlight** : `#ff9dbb` (Pastel Pink)
*   **Action** : `#ffcc00` (Retro Gold)

### Ombres
*   **Dither Pattern** : Texture en damier pour simuler la transparence (Alpha Dithering).

## 3. Principes d'Élévation & Profondeur

Le cœur de ce style réside dans l'effet "Dithered Shadow".

*   **Ombre Tramée** : Au lieu d'un aplat noir, on utilise un motif de points (checkerboard) pour l'ombre portée. Cela donne de la texture et rappelle les écrans basse résolution.
*   **Pas de Gradients, Pas de Flou**.

## 4. Motion Design

*   **Zero-Tween** : `transition: none`.
*   **Frame-based** : Les états changent instantanément.
*   **Active State** : Déplacement physique immédiat au clic (sans `ease`).

## 5. Implementation CSS (Mise à jour)

### A. La "Dithered Shadow"

Nous utilisons un pseudo-élément `::after` avec un `repeating-conic-gradient` pour créer le damier.

```css
.retro-card {
  position: relative;
  border: 4px solid #fff;
  background: #fcefed;
  /* Pas de box-shadow CSS standard pour la profondeur principale */
}

/* L'ombre tramée */
.retro-card::after {
  content: "";
  position: absolute;
  top: 8px; /* Décalage Y */
  left: 8px; /* Décalage X */
  width: 100%;
  height: 100%;
  z-index: -1;
  background-image: repeating-conic-gradient(
      var(--shadow-color) 0% 25%, 
      transparent 0% 50%
    );
  background-size: 4px 4px; /* Taille du point */
}
```

### B. Typographie & Images

Toujours `image-rendering: pixelated`.
