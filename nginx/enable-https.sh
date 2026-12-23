#!/bin/sh
set -eu

if [ -s /etc/letsencrypt/live/mydrtv/fullchain.pem ] \
  && [ -s /etc/letsencrypt/live/mydrtv/privkey.pem ]; then
    cp /etc/nginx/custom/https.conf /etc/nginx/conf.d/https.conf
else
    rm -f /etc/nginx/conf.d/https.conf
fi
