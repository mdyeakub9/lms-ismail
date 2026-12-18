// Very common passwords of 10+ characters (shorter ones fail the length rule).
// Source: frequent entries of public breach top lists, plus local variants.
export const COMMON_PASSWORDS: ReadonlySet<string> = new Set([
  "1234567890", "0123456789", "0987654321", "12345678910", "123456789a", "123456789q",
  "1234567890a", "a123456789", "q123456789", "1q2w3e4r5t", "1q2w3e4r5t6y", "q1w2e3r4t5",
  "q1w2e3r4t5y6", "1qaz2wsx3edc", "qazwsxedcrfv", "zaq12wsxcde3", "qwertyuiop", "qwertyuiop123",
  "qwerty1234", "qwerty12345", "qwerty123456", "asdfghjkl1", "asdfghjkl123", "zxcvbnm123",
  "zxcvbnm1234", "password12", "password123", "password1234", "password12345", "passw0rd12",
  "passw0rd123", "p@ssw0rd123", "p@ssword123", "iloveyou12", "iloveyou123", "welcome123",
  "welcome1234", "admin12345", "admin123456", "administrator", "letmein123", "changeme123",
  "abc1234567", "abcd123456", "abcdefghij", "abcdefgh12", "football12", "football123",
  "baseball12", "baseball123", "princess12", "princess123", "sunshine12", "sunshine123",
  "superman12", "superman123", "computer12", "computer123", "michael123", "1111111111",
  "1234512345", "1122334455", "1212121212", "9876543210", "11223344556", "bangladesh",
  "bangladesh1", "bangladesh12", "bangladesh123", "dhaka12345", "allahisgreat", "bismillah1",
  "bismillah12", "bismillah123", "alhamdulillah", "student123", "student1234", "teacher123",
  "madrasa123", "school12345", "lms1234567", "lmspassword",
]);
