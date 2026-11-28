using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SkyBridge.Application.Status;

namespace SkyBridge.Api.Controllers;

[ApiController]
[AllowAnonymous]
[Route("api/public/status")]
public class StatusController(IStatusQueries queries) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<StatusResponse>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Get(CancellationToken cancellationToken) =>
        Ok(await queries.GetAsync(cancellationToken));
}