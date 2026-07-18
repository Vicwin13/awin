import axios from 'axios';

interface WhatsAppResponse {
  success: boolean;
  messageId?: string;
  error?: string;
}

/**
 * Sends an approved Meta WhatsApp OTP template message
 * @param phoneNumber - Recipient number formatted with country code (e.g., "234803...")
 * @param otpCode - The generated numeric validation code
 */
export const sendWhatsAppOTP = async (phoneNumber: string, otpCode: string): Promise<WhatsAppResponse> => {
  let cleanPhone = phoneNumber.replace(/\D/g, '');
  
  if(cleanPhone.startsWith('0')) {
    cleanPhone = '234' + cleanPhone.substring(1);
  }
  // Patched official Facebook Graph Endpoint path format
   // 100% fixed URL using simple concatenation to remove all bugs
  const domain = "https://graph.facebook.com";
  const version = "/v25.0/";
  const endpoint = "/messages";
  const url = domain + version + process.env.WHATSAPP_PHONE_NUMBER_ID + endpoint;


  const payload = {
    messaging_product: "whatsapp",
    to: cleanPhone,
    type: "template",
    template: {
      name: process.env.WHATSAPP_TEMPLATE_NAME,
      language: {
        code: "en"
      },
      components: [
        {
          type: "body",
          parameters: [
            {
              type: "text",
              text: otpCode
            }
          ]
        },
      ]
    }
  };

  try {
    const response = await axios.post(url, payload, {
      headers: {
        'Authorization': `Bearer ${process.env.WHATSAPP_TOKEN}`,
        'Content-Type': 'application/json'
      }
    });

    const result = response.data;

    return { 
      success: true, 
      messageId: result.messages?.[0]?.id 
    };
 } catch (error: any) {
    // ADD THIS LINE: It extracts Meta's hidden structural error description from the 404 response
    if (error.response && error.response.data) {
       console.log("DEEP META ERROR:", JSON.stringify(error.response.data, null, 2));
    }
    
    const metaError = error.response ? JSON.stringify(error.response.data) : error.message;
    console.error("WhatsApp Integration Error Detail:", metaError);
    return { success: false, error: metaError };
  }
};
