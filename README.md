# Voroa webhook: start a GitHub Actions workflow after a deploy

A small Node.js service that receives the `deploy.succeeded` [Voroa webhook](https://getvoroa.com/docs/webhooks)
and starts a GitHub Actions workflow. Use it to run end-to-end tests, smoke tests or
[Checkly](https://www.checklyhq.com/) checks against every new version, or to notify another system.

Your GitHub token stays in this service. Voroa only sends the signed event; it never holds the token.

No dependencies. Node.js 18 or newer.

## How it works

1. A deploy goes live on Voroa and Voroa sends `deploy.succeeded` to this service.
2. The service verifies the signature (`verify.js`), answers `200`, and then calls GitHub's
   `workflow_dispatch` API.
3. The workflow runs with three inputs: `service_name`, `commit` and `dashboard_url`.

`examples/after-deploy.yml` is a workflow you can copy into your repository. It prints the inputs and has a
commented-out Checkly step.

## Set it up

1. **Add the workflow.** Copy `examples/after-deploy.yml` into `.github/workflows/` of the repository you
   want to run, and push it to the branch you will name in `GITHUB_REF`.
2. **Create a GitHub token.** A fine-grained personal access token with access to that one repository and
   the **Actions: Read and write** permission.
3. **Deploy this service outside Voroa.** Fork this repository and deploy it on any host that serves HTTPS on
   a public host name, with start command `npm start`. A Voroa webhook cannot call a service hosted on Voroa,
   on its Voroa address or on a custom domain. Say it answers at `https://hooks.example.com`.
4. **Add the webhook.** Go to **Webhooks** (sidebar, under **Integrations**), add one with the URL
   `https://hooks.example.com/webhook` and the **Deploy succeeded** event. Copy the signing secret.
5. **Set the environment variables** below on your host and restart the receiver.
6. Deploy any service in the workspace. The workflow appears under the repository's **Actions** tab.

## Environment variables

| Name | Value |
|---|---|
| `VOROA_WEBHOOK_SECRET` | The signing secret shown when you added the webhook (`whsec_...`) |
| `GITHUB_TOKEN` | The fine-grained token from step 2 |
| `GITHUB_OWNER` | Owner of the repository, for example `acme` |
| `GITHUB_REPO` | Repository name, for example `web` |
| `GITHUB_WORKFLOW` | Workflow file name, for example `after-deploy.yml` |
| `GITHUB_REF` | Branch the workflow runs on. Default `main` |
| `SERVICE_ID` | Optional. Only start the workflow for this Voroa service (the `service_id` in the event) |

## License

MIT
