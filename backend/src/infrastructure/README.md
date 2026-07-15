# Backend Infrastructure

This directory contains backend-wide infrastructure modules and providers.

Current responsibilities:

- Import the global configuration module
- Provide the shared Nest logger entry point
- Provide the Prisma-backed database module boundary
- Reserve a natural place for future non-business providers

This layer must not contain business modules such as users, products, packages, files, or search.
