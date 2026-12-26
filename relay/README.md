# Multiplayer relay

A small Cloudflare Worker that passes drone positions between players in the same city.
Players connect only to it, so they never see each other's IP address. It stores and logs nothing.

Deploy: `cd relay && npx wrangler deploy`
