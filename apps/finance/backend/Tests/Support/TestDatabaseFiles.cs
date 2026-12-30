namespace Tests.Support;

/// <summary>
/// Removes a test's SQLite database file, with the write-ahead log and shared-memory files SQLite keeps beside it.
/// </summary>
internal static class TestDatabaseFiles
{
    /// <summary>
    /// Deletes the database file and its side files, where they exist.
    /// </summary>
    public static void Delete(string databasePath)
    {
        foreach (string path in new[] { databasePath, databasePath + "-wal", databasePath + "-shm" })
        {
            File.Delete(path);
        }
    }
}
