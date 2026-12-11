# 使用 GitHub Actions 自动发布

本项目使用 npm Trusted Publishing。GitHub Actions 通过 OIDC 获取短期凭证，不需要在 GitHub Secrets 或本地保存 npm Token。

## 首次发布

npm 需要先有包，才能在包的设置中配置 Trusted Publisher。因此 `hanzi-spec@0.1.0` 需要先在本地手动发布一次：

```powershell
npm publish --registry=https://registry.npmjs.org
```

如果账号要求 2FA，可使用一次性、短期且仅限必要范围的 granular access token 完成首次发布。首次发布后撤销该 Token，不要把 Token 写入仓库或 GitHub Secrets。

## 配置 Trusted Publisher

首次发布完成后：

1. 打开 npm 上 `hanzi-spec` 包的 **Settings → Publishing access**。
2. 在 **Trusted Publisher** 中选择 **GitHub Actions**。
3. 按以下值填写：

   | 字段 | 值 |
   | --- | --- |
   | Organization or user | `jianxiujiucan` |
   | Repository | `hanzi-spec` |
   | Workflow filename | `publish.yml` |
   | Environment name | 留空 |
   | Allowed actions | 允许 `npm publish` |

4. 保存配置，并在两天内完成一次成功的 Actions 发布，否则配置会过期。

不要设置 GitHub Secrets 中的 `NPM_TOKEN`，工作流不需要它。

## 发布新版本

在本地升级版本并推送：

```powershell
npm version patch
git push origin master --follow-tags
```

然后创建并发布 GitHub Release。Release 标签必须为 `v` 加 `package.json` 中的版本号，例如 `v0.1.1`。也可以使用 GitHub CLI：

```powershell
gh release create v0.1.1 --generate-notes
```

Release 发布后，`.github/workflows/publish.yml` 会自动：

1. 检查 Release 标签与包版本是否一致。
2. 安装依赖并运行测试。
3. 通过 Trusted Publishing 发布到 npm，并附加 provenance 信息。

也可以在 GitHub 的 **Actions → Publish to npm → Run workflow** 中手动触发当前分支的发布。

发布后检查：

```powershell
npm view hanzi-spec version --registry=https://registry.npmjs.org
```
