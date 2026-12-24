# PostgreSQL の公式イメージに入っているパッケージの配布元から、PgBouncer を入れる
FROM postgres:19.0
RUN apt-get update \
  && apt-get install -y --no-install-recommends 'pgbouncer=1.26.2-*' \
  && rm -rf /var/lib/apt/lists/*
USER postgres
ENTRYPOINT []
CMD ["pgbouncer", "/etc/pgbouncer/pgbouncer.ini"]
