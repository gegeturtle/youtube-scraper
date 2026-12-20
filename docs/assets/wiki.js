const codes = document.querySelectorAll(
  "pre > code.language-mermaid, .language-mermaid pre > code",
);

if (codes.length) {
  try {
    const { default: mermaid } = await import(
      "https://cdn.jsdelivr.net/npm/mermaid@11.12.2/dist/mermaid.esm.min.mjs"
    );
    mermaid.initialize({ startOnLoad: false, theme: "dark", securityLevel: "strict" });

    for (const [index, code] of codes.entries()) {
      try {
        const { svg } = await mermaid.render(`wiki-diagram-${index}`, code.textContent);
        const figure = document.createElement("figure");
        figure.className = "wiki-diagram";
        figure.innerHTML = svg;
        const original = code.closest(".language-mermaid.highlighter-rouge") ?? code.closest("pre");
        original?.replaceWith(figure);
      } catch (error) {
        console.warn("Could not render a wiki diagram.", error);
      }
    }
  } catch (error) {
    console.warn("Could not load the wiki diagram renderer.", error);
  }
}
