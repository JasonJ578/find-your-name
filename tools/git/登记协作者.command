#!/bin/bash
set -e
cd "$(dirname "$0")/../.."

echo "登记协作者身份证"
read -rp "GitHub 用户名: " gh
read -rp "GitHub 邮箱: " email
if [ -z "$gh" ] || [ -z "$email" ]; then
  echo "用户名和邮箱不能为空。"
  exit 1
fi

mkdir -p 协作者身份证
cat > "协作者身份证/$gh.json" <<EOF
{
  "github": "$gh",
  "email": "$email",
  "registeredAt": "$(date +%F)"
}
EOF

git config --local user.name "$gh"
git config --local user.email "$email"

git add "协作者身份证/$gh.json"
if ! git diff --cached --quiet; then
  git commit -m "登记协作者：$gh"
else
  echo "身份证已存在，跳过提交。"
fi

mkdir -p .git/hooks
cp tools/git/pre-push .git/hooks/pre-push
chmod +x .git/hooks/pre-push

echo "已登记：$gh"
echo "现在可以 commit / push。"
