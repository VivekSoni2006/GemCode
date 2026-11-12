// import jwt from "jsonwebtoken";
// import redisClient from "../services/redis.service.js";


// const authUser = async (req , res , next) => {
//     try {
//         const token = req.cookies.token || req.headers.authorization.split(' ')[1];

//         if(!token) {
//             return res.status(401).json({
//                 error : "unathorized user"
//             })
//         }

//         const isBlackListed = await redisClient.get(token);

//         if(isBlackListed) {
//             res.cookie("token" , "");
//             return res.status(401).json({
//                 error : "unathorized user"
//             })
//         }

//         const decoded = jwt.verify(token , process.env.JWT_SECRET);

//         req.user = decoded;

//         next();

//     } catch (err){
//         res.status(401).send({
//             error : "please authenticate"
//         })
//     }
// }

// export default authUser;


import jwt from "jsonwebtoken";
import redisClient from "../services/redis.service.js";

const authUser = async (req, res, next) => {
    try {
        // Get token from Authorization header or cookies
        const authHeader = req.headers.authorization;

        const token =
            req.cookies?.token ||
            (authHeader?.startsWith("Bearer ")
                ? authHeader.split(" ")[1]
                : null);

        if (!token) {
            return res.status(401).json({
                error: "Unauthorized user: Token missing"
            });
        }

        // Check blacklist
        const isBlackListed = await redisClient.get(token);

        if (isBlackListed) {
            res.clearCookie("token");

            return res.status(401).json({
                error: "Unauthorized user: Token blacklisted"
            });
        }

        // Verify JWT
        const decoded = jwt.verify(token, process.env.JWT_SECRET_KEY);

        req.user = decoded;

        next();

    } catch (err) {
        console.error("Authentication error:", err.message);

        return res.status(401).json({
            error: "Please authenticate",
            details: err.message
        });
    }
};

export default authUser;