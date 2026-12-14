#!/bin/sh
# Pemakaian: sh scripts/coverage.sh cover.out
# Gagal bila coverage concept/syncs < 80% atau api < 70%.
awk 'NR>1 { split($1, a, ":"); n[$1] = $2; if ($3 > 0) hit[$1] = 1; file[$1] = a[1] }
END {
  for (k in n) { d = file[k]; sub(/\/[^\/]*$/, "", d); total[d] += n[k]; if (hit[k]) cov[d] += n[k] }
  for (d in total) {
    if (d ~ /\/db$/) continue
    min = 0
    if (d ~ /internal\/concepts\/|internal\/syncs$/) min = 80
    if (d ~ /internal\/api$/) min = 70
    if (!min) continue
    p = 100 * cov[d] / total[d]
    printf "%5.1f%% (min %d%%)  %s\n", p, min, d
    if (p < min) bad = 1
  }
  exit bad
}' "$1"
