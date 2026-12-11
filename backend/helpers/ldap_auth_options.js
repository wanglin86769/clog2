const ldapConfig = require('../config/ldap.js');

/**
 * Escape a value for use inside an LDAP filter assertion (RFC 4515).
 * Kept for callers that build filters manually; ldap-authentication 4
 * already escapes when substituting {{username}} into usernameFilter.
 */
function escapeLdapFilterValue(value) {
    return String(value)
        .replace(/\\/g, '\\5c')
        .replace(/\*/g, '\\2a')
        .replace(/\(/g, '\\28')
        .replace(/\)/g, '\\29')
        .replace(/\0/g, '\\00');
}

/**
 * Normalize login name: strip email domain if present (uid is used for search).
 */
function normalizeUsername(username) {
    if (!username) {
        return username;
    }
    return username.includes('@') ? username.split('@')[0] : username;
}

/**
 * Build options for ldap-authentication 4 (search-bind / library "admin" mode).
 * searchBindDn maps to library adminDn — meaning is search account, not directory root.
 * searchFilter uses library placeholder {{username}} (passed through as usernameFilter).
 */
function buildLdapAuthOptions(username, password) {
    if (!ldapConfig.directory) {
        throw new Error('LDAP directory (URL) is not configured.');
    }
    if (!ldapConfig.baseDn) {
        throw new Error('LDAP baseDn is not configured.');
    }
    if (!ldapConfig.searchFilter) {
        throw new Error('LDAP searchFilter is not configured.');
    }
    if (!ldapConfig.searchFilter.includes('{{username}}')) {
        throw new Error(
            'LDAP searchFilter must contain {{username}}. Example: (uid={{username}})'
        );
    }
    if (!ldapConfig.searchBindDn || !ldapConfig.searchBindPassword) {
        throw new Error('LDAP searchBindDn and searchBindPassword are required (no anonymous search).');
    }
    if (!username || !password) {
        throw new Error('Username and password are required.');
    }

    const normalizedUsername = normalizeUsername(username);
    const uidAttribute = ldapConfig.uidAttribute || 'uid';

    const attributes = [
        ldapConfig.emailAttribute,
        ldapConfig.displayNameAttribute,
        uidAttribute,
        'dn'
    ].filter(Boolean);

    return {
        ldapOpts: {
            url: ldapConfig.directory,
            // tlsOptions: { rejectUnauthorized: false }
        },
        adminDn: ldapConfig.searchBindDn,
        adminPassword: ldapConfig.searchBindPassword,
        userSearchBase: ldapConfig.baseDn,
        usernameFilter: ldapConfig.searchFilter,
        username: normalizedUsername,
        userPassword: password,
        attributes: attributes,
        // starttls: false
    };
}

module.exports = {
    buildLdapAuthOptions,
    normalizeUsername,
    escapeLdapFilterValue,
};
