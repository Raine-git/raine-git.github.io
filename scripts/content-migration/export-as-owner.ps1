param([string]$Destination = "../raine-website-content")
$credential = Get-Credential -Message "Enter the email and password you use on your website admin page"
if (!$credential) { return }
try {
    $env:RAINE_EDITOR_EMAIL = $credential.UserName
    $env:RAINE_EDITOR_PASSWORD = $credential.GetNetworkCredential().Password
    node (Join-Path $PSScriptRoot 'export-content-repository.cjs') $Destination
} finally {
    Remove-Item Env:RAINE_EDITOR_EMAIL, Env:RAINE_EDITOR_PASSWORD -ErrorAction SilentlyContinue
}
