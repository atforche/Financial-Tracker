using System.Security.Cryptography;
using Microsoft.IdentityModel.Tokens;

namespace Rest.Authentication;

/// <summary>
/// The RSA keys that sign and encrypt tokens, kept as files in the data volume so that they survive restarts and are
/// backed up with the database.
/// </summary>
public static class SigningKeys
{
    /// <summary>
    /// Loads a key from a PEM file, creating the file with a new key the first time.
    /// </summary>
    public static RsaSecurityKey LoadOrCreate(string directory, string name)
    {
        string path = Path.Combine(directory, $"{name}.pem");
#pragma warning disable CA2000 // The key owns the RSA instance for the life of the service.
        var rsa = RSA.Create(2048);
#pragma warning restore CA2000
        if (File.Exists(path))
        {
            rsa.ImportFromPem(File.ReadAllText(path));
        }
        else
        {
            _ = Directory.CreateDirectory(directory);
            File.WriteAllText(path, rsa.ExportRSAPrivateKeyPem());
            if (!OperatingSystem.IsWindows())
            {
                File.SetUnixFileMode(path, UnixFileMode.UserRead | UnixFileMode.UserWrite);
            }
        }
        return new RsaSecurityKey(rsa) { KeyId = name };
    }
}
