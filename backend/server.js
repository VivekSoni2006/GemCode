import dotenv from "dotenv";
dotenv.config();

import http from "http";
import app from "./app.js";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { Server } from "socket.io";

import projectModel from "./models/project.model.js";
import userModel from "./models/user.model.js";
import redisClient from "./services/redis.service.js";
import { generateResult } from "./services/ai.service.js";

const port = process.env.PORT || 3000;

const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: process.env.CLIENT_URL || "http://localhost:5173",
        methods: ["GET", "POST"],
        credentials: true
    }
});

io.use(async (socket , next) => {
    try {

        const authorization = socket.handshake.headers.authorization;
        const token = socket.handshake.auth?.token || (
            authorization?.startsWith("Bearer ")
                ? authorization.slice(7)
                : null
        );
        const projectId = socket.handshake.query.projectId;

        if(!token) {
            return next(new Error("Socket.io authorization error"));
        }
        if(!projectId) {
            return next(new Error("projectId is not found"))
        }
        if(!mongoose.Types.ObjectId.isValid(projectId)) {
            return next(new Error("Invalid Project"))
        }

        const decoded = jwt.verify(token , process.env.JWT_SECRET_KEY);

        if(!decoded) {
            return next(new Error("Token authentication error"))
        }

        const isBlackListed = await redisClient.get(token);
        if (isBlackListed) {
            return next(new Error("Socket.io authorization error"));
        }

        const user = await userModel.findOne({
            email: decoded.email
        }).select("_id");

        if (!user) {
            return next(new Error("Socket.io authorization error"));
        }

        socket.project = await projectModel.findOne({
            _id: projectId,
            users: user._id
        });

        if (!socket.project) {
            return next(new Error("Project access denied"));
        }

        socket.user = decoded;
        socket.userId = user._id.toString();

        next();


    } catch(err) {
        next(err);
    }
})


io.on('connection', socket => {
    console.log("a user connected");

    socket.roomId = socket.project._id.toString();

    socket.join(socket.roomId);

    socket.on("project-message" , async (data)=> {
        console.log(data);

        const message = data.message;
        const aiIsPresentInMessage = message.startsWith("@ai");

        socket.broadcast.to(socket.roomId).emit("project-message" , data);

        if(aiIsPresentInMessage) {

            const prompt = message.replace("@ai" , "");
            
            const result = await generateResult(prompt);

            io.to(socket.roomId).emit("project-message" , {
                message: result,
                sender : {
                    _id: "ai",
                    name : "AI" ,
                    email : "AI"
                }
            })
            return;
        }
    })

    socket.on('event', data => { /* … */ });
    socket.on('disconnect', () => { 
        console.log("user disconnected");
        socket.leave(socket.roomId);
     });
}); 

server.listen(port, ()=> {
    console.log(`server is running on port ${port}`)
})