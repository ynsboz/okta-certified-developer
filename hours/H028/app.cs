#:sdk Microsoft.NET.Sdk.Web

var app = WebApplication.Create();

app.UseCors(static policy =>
{
    policy.WithOrigins("http://localhost:3000");
    policy.AllowAnyHeader();
});
app.UseStaticFiles("/public");

app.Run("http://localhost:5000");
