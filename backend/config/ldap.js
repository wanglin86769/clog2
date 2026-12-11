/**
 * LDAP settings (concept aligned with GlassFish LDAPRealm; filter syntax is ldap-authentication's).
 * Mode: search-bind account search, then user password bind. No anonymous, no DN template.
 *
 * Keys: directory, baseDn, searchFilter, searchBindDn, searchBindPassword
 * searchFilter must use {{username}} (library placeholder), e.g. (uid={{username}})
 */
module.exports = {
  // ldap://host:port
  directory: "ldap://192.168.8.10:389",

  // User search base
  baseDn: "ou=People,dc=ihep,dc=ac,dc=cn",

  // Passed to ldap-authentication as usernameFilter
  // Simple: (uid={{username}})
  // Complex e.g. (&(objectClass=inetOrgPerson)(uid={{username}}))
  searchFilter: "(uid={{username}})",

  // Search-bind account (delivery default: directory admin)
  searchBindDn: "cn=admin,dc=ihep,dc=ac,dc=cn",
  searchBindPassword: "change-me",

  // Clog attribute mapping
  emailAttribute: "mail",
  displayNameAttribute: "displayName",
  uidAttribute: "uid",

  // Optional later (not used yet):
  // groupBaseDn: "ou=Groups,dc=ihep,dc=ac,dc=cn",
  // groupSearchFilter: "(member=%d)",
}
