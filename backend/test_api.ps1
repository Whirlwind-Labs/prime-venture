try {
    $resp = Invoke-WebRequest -Uri 'http://localhost:3001/api/captivate/overview' -UseBasicParsing
    Write-Output "Status: $($resp.StatusCode)"
    $content = $resp.Content
    Write-Output $content.Substring(0, [Math]::Min(600, $content.Length))
} catch {
    Write-Output "Error: $_"
}
