/// <reference types="astro/client" />
declare namespace App {
  interface Locals {
    /** Visitor counters for the footer; counted eagerly for a person's view of a public page, read lazily elsewhere. */
    visits?: () => Promise<import('./server/visit-counter').VisitTotals | null>;
  }
}
