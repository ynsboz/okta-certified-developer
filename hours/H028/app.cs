#:sdk Microsoft.NET.Sdk.Web

var builder = WebApplication.CreateBuilder();

// builder.Services.AddCors(static options =>
// {
//     options.AddPolicy(
//         "AllowHttpLocalhost3000",
//         static policy =>
//         {
//             policy.WithOrigins("http://localhost:3000").AllowAnyHeader();
//         }
//     );
// });

var app = builder.Build();

app.UseStaticFiles("/public");

// app.UseCors();

app.Run("http://localhost:5000");
// Access to fetch at 'http://localhost:3000/user/1' from origin 'http://localhost:4000'
// has been blocked by CORS policy: The 'Access-Control-Allow-Origin' header has a value
// 'http://localhost:5000' that is not equal to the supplied origin. Have the server supplied
// the header with a valid value.
// app.Run("http://localhost:4000");
