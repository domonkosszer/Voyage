/** @type {import('next').NextConfig} */
const nextConfig = {
    allowedDevOrigins: [
        "192.168.*.*",
        "10.*.*.*",
        "172.*.*.*",
        "100.*.*.*",
        "*.local",
        "*.ts.net",
    ],
    turbopack: {
        root: __dirname,
    },
};

module.exports = nextConfig;
