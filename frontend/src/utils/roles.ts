export function roleName(role: string): string {
  switch (role) {
    case "ADMIN":
      return "Municipal operator";
    case "TEAM_MEMBER":
      return "Field team";
    default:
      return "Citizen";
  }
}