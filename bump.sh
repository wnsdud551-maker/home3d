#!/bin/sh
# 새 버전 번호를 찍어 index.html·version.json을 다시 만들어요 (열려 있는 휴대폰이 새 버전으로 다시 불러와요).
v=$(date -u +%Y%m%d%H%M%S)
node src/build.js "$v"
