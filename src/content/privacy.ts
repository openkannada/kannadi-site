// Copy for the privacy page. Strings are trusted HTML. Update it with any change to what the editor stores or the form collects.

export const PRIVACY_UPDATED = "2026-12-10";

export const PRIVACY_SECTIONS = [
  {
    heading: "The editor",
    paragraphs: [
      "The converter and the editor run in your browser. Files you open or paste are converted on your device and are not uploaded.",
      "The editor keeps your last few documents in this browser's storage, so they are still there when you come back. Clearing the site's data in your browser removes them. Your light or dark theme choice is kept the same way, and so are the words you add to the spell checker's dictionary. Words you tell it to ignore are kept with their document. Text you paste on the home page reaches the editor through the tab's session storage, so it never appears in the address.",
      "The editor downloads its typing model, word list and spell checker from openkannada.org. Spell check runs in your browser, and nothing about what you type is sent back.",
    ],
  },
  {
    heading: "Cookies and analytics",
    paragraphs: ["The site sets no cookies and runs no analytics. The one exception is the sign-in cookie for invited reviewers, described below."],
  },
  {
    heading: "Hosting",
    paragraphs: [
      "The site runs on Cloudflare. Like any web host, Cloudflare receives your IP address and the pages you request in order to serve them. I don't keep request logs.",
    ],
  },
  {
    heading: "The contribute form",
    paragraphs: [
      'If you fill in the form on the <a href="/contribute/">contribute page</a>, I store what you enter: your name, email, place, an optional link, the areas you would like to help with, your experience, the hours you can give, how well you know Kannada, and the language of the form. It is stored in a Cloudflare database, and I use it only to contact you about helping with Open Kannada.',
      "The form uses Cloudflare Turnstile to stop spam. Turnstile loads a script from Cloudflare, and your IP address is sent to Cloudflare for the check. It is not stored with your answers.",
      'To see or delete what you sent, write to <a href="mailto:hello@openkannada.org">hello@openkannada.org</a>, and I will delete it.',
    ],
  },
  {
    heading: "Reader review",
    paragraphs: [
      "Reader review is a page for Kannada readers I invite to check our converter lines, dictionary words and test answers. If you are not invited, none of this applies to you.",
      "Your invite is a link with a code in it. I keep only a scrambled form of the code, the name I gave your invite, which sets of lines you may check, when you last signed in, and your answers: Correct, Fix with your corrected text, or Not sure with your note, and when you gave each one. The exports I use to update the test files name reviewers by number, and can include the name I gave your invite.",
      "Signing in sets 1 cookie, used only by the review page, that keeps you signed in on that device for 180 days. Your browser also remembers which set of lines you last chose. Signing in and saving answers use Cloudflare Turnstile, as the contribute form does.",
      'To see or delete your answers, or to close your invite, write to <a href="mailto:hello@openkannada.org">hello@openkannada.org</a>.',
    ],
  },
  {
    heading: "Changes",
    paragraphs: ["If this page changes, the date below changes too."],
  },
] as const;
