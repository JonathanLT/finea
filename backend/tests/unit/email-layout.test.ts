import { expect, it } from "vitest";
import { renderEmail } from "../../src/lib/emailLayout.js";

it("escapes names typed by members in the HTML version, and keeps them as they are in the text", () => {
  const name = `L'été & <a href="https://evil.example">cliquez</a>`;
  const { html, text } = renderEmail({
    language: "fr",
    subject: name,
    body: [name, [{ label: name, value: "1 €" }]],
    action: { label: "Ouvrir", url: "http://localhost/?a=1&b=2" },
    footer: { text: name, link: { label: name, url: "http://localhost/" } }
  });

  expect(html).not.toContain('evil.example"');
  expect(html.match(/L&#39;été &#38; &#60;a href=&#34;/g)).toHaveLength(5);
  expect(html).toContain('href="http://localhost/?a=1&#38;b=2"');
  expect(text).toContain(`- ${name} : 1 €`);
});
