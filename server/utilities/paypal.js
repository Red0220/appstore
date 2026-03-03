

export const getAccessToken = async () => {
    const auth = Buffer.from(
        `${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_SECRET_KEY}`,
    ).toString('base64');
    try {
        const res = await fetch('https://api-m.sanbox.paypal.com/v1/oauth2/token',{
            method: 'POST',
            headers: {
                Authorization: `Basic ${auth}`,
                "Content-Type": "application/x-www-form-urlencoded"
            },
            body: 'grant_type=client_credentials',
        })
        const data = await res.json();
        return data.access_token;
    } catch (error) {
        console.error('Error fetching PayPal access token:', error);
    }
}