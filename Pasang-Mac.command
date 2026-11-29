#!/bin/bash
cd "$(dirname "$0")"
node cli/index.mjs --all
echo ""
read -p "Tekan Enter untuk menutup..."
