$location = Get-Location
$appRepoDir = "$PSScriptRoot/../../sneat-apps"

Set-Location -Path $appRepoDir

pnpm run nx build sneat-app --source-map=true --base-href=/pwa/

$websiteDir = "$PSScriptRoot/../websites/sneat.app"
rm -rf $websiteDir/pwa
copy-item $appRepoDir/dist/apps/sneat-app $websiteDir/pwa -force -recurse

Set-Location -Path $PSScriptRoot/..
#$pwaIndexHtml = 'websites/sneat.app/pwa/index.html'
#(Get-Content $pwaIndexHtml) -replace '<base href="/"', '<base href="/pwa/"' | Out-File -encoding UTF8 $pwaIndexHtml

Set-Location -Path $location
firebase deploy --only hosting:sneat-eu --project=sneat-eu
