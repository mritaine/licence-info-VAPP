#include "speedywagon.h"
#include <string>
#include <vector>
namespace speedywagon {

// Enter your code below:
bool connection_check (pillar_men_sensor* ptr){
    return ptr != nullptr;
}

int activity_counter(pillar_men_sensor* ptr, int capacity){
    int activ = 0;
    for (int i=0; i< capacity; i++){
        activ += (ptr+i) -> activity;
    }
    return activ;
}
bool alarm_control(pillar_men_sensor* ptr){
    return connection_check(ptr) && ptr -> activity >0;
}
    
bool uv_alarm(pillar_men_sensor* ptr){
    if (!connection_check(ptr)){
        return false;
    }
    return uv_light_heuristic(&ptr -> data) > ptr -> activity;
}
    
// Please don't change the interface of the uv_light_heuristic function
int uv_light_heuristic(std::vector<int>* data_array) {
    double avg{};
    for (auto element : *data_array) {
        avg += element;
    }
    avg /= data_array->size();
    int uv_index{};
    for (auto element : *data_array) {
        if (element > avg) ++uv_index;
    }
    return uv_index;
}

}  // namespace speedywagon
