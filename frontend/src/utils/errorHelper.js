/**
 * Helper to parse network/Axios error messages consistently.
 * @param {any} error - The error object caught
 * @param {string} defaultMessage - The fallback message if none is found
 * @returns {string} User-friendly error message
 */
export const getNetworkErrorMessage = (error, defaultMessage = 'Une erreur est survenue.') => {
  if (!error) return defaultMessage;
  
  if (error.response) {
    // The server responded with a status code outside the 2xx range
    const data = error.response.data;
    if (data) {
      if (typeof data === 'string') return data;
      if (data.error) return data.error;
      if (data.message) return data.message;
      if (data.detail) return data.detail;
      // Handle Django-style validation error dicts: e.g. { "non_field_errors": [...] } or { "field": [...] }
      if (typeof data === 'object') {
        const values = Object.values(data);
        if (values.length > 0) {
          const firstVal = values[0];
          if (Array.isArray(firstVal) && firstVal.length > 0) {
            return firstVal[0];
          }
          if (typeof firstVal === 'string') {
            return firstVal;
          }
        }
      }
    }
    return `Erreur du serveur (code ${error.response.status}).`;
  } else if (error.request) {
    // The request was made but no response was received
    return 'Impossible de contacter le serveur. Veuillez vérifier votre connexion internet.';
  } else {
    // Error occurred while setting up the request
    return error.message || defaultMessage;
  }
};

/**
 * Alias for {@link getNetworkErrorMessage} with a shorter, ergonomic name.
 * Parses an Axios/network error and returns a user-friendly French string.
 *
 * @param {any}    err            - The caught error object
 * @param {string} [defaultMessage='Une erreur est survenue.'] - Fallback message
 * @returns {string} User-friendly error message
 */
export const parseApiError = (err, defaultMessage = 'Une erreur est survenue.') =>
  getNetworkErrorMessage(err, defaultMessage);
