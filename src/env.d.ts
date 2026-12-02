/// <reference types="astro/client" />

declare namespace App {
  interface Locals {
    /** The signed-in admin on /admin pages (set by src/middleware.ts). */
    admin?: import('./lib/auth').AdminUser;
  }
}
